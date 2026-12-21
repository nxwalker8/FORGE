import { createHmac, timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { Sandbox } from "@vercel/sandbox";

const PROJECT_ID = "prj_MTPAuxAUxuOFFkPmavfXqKRTv6a6";
const TEAM_ID = "team_3A1ZYWKe2t6f1x0DTavxht0N";
const BASE_SANDBOX = "forge-agent-runtime-test";
const MAX_SESSION_MS = 45 * 60 * 1000;
const AGENT_SERVER_VERSION = "1.73.1";

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

function hmac(master: string, value: string): string {
  return createHmac("sha256", master).update(value).digest("hex");
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function getAuthenticatedUser(request: Request): Promise<{ id: string; email?: string; name?: string; activeOrganizationId?: string } | null> {
  const baseUrl = process.env.NEON_AUTH_BASE_URL?.replace(/\/+$/, "");
  if (!baseUrl) throw new Error("Neon Auth is not configured on the server.");
  const response = await fetch(baseUrl + "/get-session", {
    method: "GET",
    headers: { cookie: request.headers.get("cookie") ?? "" },
    cache: "no-store",
  });
  if (!response.ok) return null;
  const payload = await response.json().catch(() => null);
  const user = payload?.user ?? payload?.data?.user;
  const session = payload?.session ?? payload?.data?.session;
  if (!user || !session || typeof user.id !== "string" || !user.id) return null;
  return {
    id: user.id,
    email: typeof user.email === "string" ? user.email : undefined,
    name: typeof user.name === "string" ? user.name : undefined,
    activeOrganizationId: typeof session.activeOrganizationId === "string" ? session.activeOrganizationId : undefined,
  };
}

async function ensureAccount(
  user: { id: string; email?: string; name?: string; activeOrganizationId?: string },
  userHash: string,
) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("The FORGE database is not configured.");
  const sql = neon(databaseUrl);
  const [existingOrg] = await sql`
    SELECT o.id, o.name
    FROM neon_auth.organization o
    JOIN neon_auth.member m ON m."organizationId" = o.id
    WHERE m."userId" = ${user.id}::uuid
      AND (${user.activeOrganizationId ?? null}::uuid IS NULL OR o.id = ${user.activeOrganizationId ?? null}::uuid)
    ORDER BY o."createdAt" ASC
    LIMIT 1
  `;

  let organization = existingOrg;
  let createdOrganization = false;
  if (!organization) {
    const accountLabel = user.name?.trim() || user.email?.split("@")[0] || "Personal";
    const [created] = await sql`
      INSERT INTO neon_auth.organization (name, slug, "createdAt")
      VALUES (${accountLabel + "'s FORGE Workspace"}, ${"forge-" + userHash}, now())
      ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
      RETURNING id, name
    `;
    organization = created;
    await sql`
      INSERT INTO neon_auth.member ("organizationId", "userId", role, "createdAt")
      VALUES (${organization.id}::uuid, ${user.id}::uuid, 'owner', now())
      ON CONFLICT DO NOTHING
    `;
    createdOrganization = true;
  }

  const [workspace] = await sql`
    INSERT INTO forge.workspaces (organization_id, name, slug, created_by)
    VALUES (${organization.id}::uuid, 'Personal Workspace', 'personal', ${user.id}::uuid)
    ON CONFLICT (organization_id, slug)
    DO UPDATE SET updated_at = now()
    RETURNING id
  `;

  await sql`
    INSERT INTO forge.subscriptions (
      organization_id, plan_code, status, current_period_start, metadata
    )
    VALUES (
      ${organization.id}::uuid, 'free', 'active', now(),
      '{"launch_tier":"free","billing_enabled":false}'::jsonb
    )
    ON CONFLICT (organization_id) DO NOTHING
  `;

  await sql`
    INSERT INTO forge.user_preferences (user_id, active_organization_id, preferences)
    VALUES (
      ${user.id}::uuid, ${organization.id}::uuid,
      '{"theme":"system","plan":"free"}'::jsonb
    )
    ON CONFLICT (user_id)
    DO UPDATE SET active_organization_id = EXCLUDED.active_organization_id, updated_at = now()
  `;

  if (createdOrganization) {
    await sql`
      INSERT INTO forge.audit_log (organization_id, actor_user_id, action, resource_type, resource_id, metadata)
      VALUES (
        ${organization.id}::uuid, ${user.id}::uuid, 'account.provisioned',
        'organization', ${organization.id}, '{"plan":"free"}'::jsonb
      )
    `;
    await sql`
      INSERT INTO forge.usage_events (workspace_id, user_id, event_type, quantity, unit, provider, idempotency_key, metadata)
      VALUES (
        ${workspace.id}::uuid, ${user.id}::uuid, 'account_provisioned',
        1, 'event', 'forge', ${"account:" + user.id},
        '{"plan":"free"}'::jsonb
      )
      ON CONFLICT (idempotency_key) DO NOTHING
    `;
  }

  return {
    organizationId: organization.id as string,
    workspaceId: workspace.id as string,
    planCode: "free",
  };
}

async function ensureAgentServer(sandbox: Sandbox): Promise<void> {
  const probe = await sandbox.runCommand(
    "bash",
    ["-lc", "curl -fsS http://127.0.0.1:8000/alive >/dev/null"],
    { timeoutMs: 5_000 },
  );
  if (probe.exitCode === 0) return;

  await sandbox.runCommand(
    "bash",
    [
      "-lc",
      "nohup agent-server --host 0.0.0.0 --port 8000 >/tmp/forge-agent-server.log 2>&1 </dev/null &",
    ],
    { timeoutMs: 5_000 },
  );

  const ready = await sandbox.runCommand(
    "bash",
    [
      "-lc",
      "for i in $(seq 1 25); do curl -fsS http://127.0.0.1:8000/alive >/dev/null && exit 0; sleep 1; done; cat /tmp/forge-agent-server.log 2>/dev/null || true; exit 1",
    ],
    { timeoutMs: 30_000 },
  );
  if (ready.exitCode !== 0) throw new Error("The private Agent Server did not become ready.");
}

export async function loader({ request }: { request: Request }) {
  const cronSecret = process.env.FORGE_CRON_SECRET;
  const querySecret = new URL(request.url).searchParams.get("refresh") ?? "";
  const authorization = request.headers.get("authorization") ?? (querySecret ? "Bearer " + querySecret : "");
  if (cronSecret && safeEqual(authorization, "Bearer " + cronSecret)) {
    if (!process.env.VERCEL_OIDC_TOKEN) {
      return json({ error: "Vercel Sandbox credentials are unavailable in this deployment." }, 503);
    }
    const base = await Sandbox.get({
      name: BASE_SANDBOX,
      resume: true,
      projectId: PROJECT_ID,
      teamId: TEAM_ID,
    });
    await base.update({
      persistent: true,
      snapshotExpiration: 0,
      keepLastSnapshots: { count: 1, expiration: 0 },
    });
    await base.snapshot({ expiration: 0 });
    return json({ ok: true, baseSnapshot: "refreshed", expiration: "never" });
  }

  return json({
    ok: true,
    service: "FORGE Agent Provisioner",
    agentServerVersion: AGENT_SERVER_VERSION,
    sandboxProvisioningReady: Boolean(
      process.env.VERCEL_OIDC_TOKEN &&
      process.env.FORGE_ENCRYPTION_KEY &&
      process.env.NEON_AUTH_BASE_URL
    ),
  });
}

export async function action({ request }: { request: Request }) {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return json({ error: "Cross-origin requests are not allowed." }, 403);
  }

  const masterKey = process.env.FORGE_ENCRYPTION_KEY;
  if (!masterKey || masterKey.length < 32) {
    return json({ error: "FORGE secure provisioning is not configured." }, 503);
  }
  if (!process.env.VERCEL_OIDC_TOKEN) {
    return json({ error: "Private compute is not enabled for this deployment yet." }, 503);
  }

  let user: { id: string; email?: string; name?: string; activeOrganizationId?: string } | null;
  try {
    user = await getAuthenticatedUser(request);
  } catch {
    return json({ error: "Account verification is temporarily unavailable." }, 503);
  }
  if (!user) return json({ error: "Sign in to create your private FORGE workspace." }, 401);

  const userHash = hmac(masterKey, "forge:user:" + user.id).slice(0, 24);
  let account: { organizationId: string; workspaceId: string; planCode: string };
  try {
    account = await ensureAccount(user, userHash);
  } catch {
    return json({ error: "Your FORGE account workspace could not be initialized. Please retry." }, 503);
  }
  const sessionApiKey = hmac(masterKey, "forge:session:" + user.id);
  const secretKey = hmac(masterKey, "forge:secret:" + user.id);
  const sandboxName = "forge-user-" + userHash;
  const corsOrigins = [origin];

  const sandboxEnv = {
    OH_SESSION_API_KEYS_0: sessionApiKey,
    SESSION_API_KEY: sessionApiKey,
    OH_SECRET_KEY: secretKey,
    OH_CONVERSATION_RUNTIME: "local",
    OH_ALLOW_CORS_ORIGINS: JSON.stringify(corsOrigins),
  };

  let sandbox: Sandbox;
  try {
    sandbox = await Sandbox.get({
      name: sandboxName,
      resume: true,
      projectId: PROJECT_ID,
      teamId: TEAM_ID,
    });
  } catch (error) {
    const message = String(error).toLowerCase();
    if (
      !message.includes("404") &&
      !message.includes("not found") &&
      !message.includes("does not exist")
    ) {
      return json({ error: "Your private workspace could not be resumed. Please retry." }, 503);
    }
    try {
      sandbox = await Sandbox.fork({
        sourceSandbox: BASE_SANDBOX,
        name: sandboxName,
        projectId: PROJECT_ID,
        teamId: TEAM_ID,
        resources: { vcpus: 1 },
        timeout: MAX_SESSION_MS,
        ports: [8000],
        persistent: true,
        snapshotExpiration: 0,
        keepLastSnapshots: { count: 1, expiration: 0 },
        env: sandboxEnv,
      });
    } catch {
      return json({ error: "FORGE could not create your private compute workspace. Please retry shortly." }, 503);
    }
  }

  try {
    await ensureAgentServer(sandbox);
    const agentServerUrl = sandbox.domain(8000).replace(/\/+$/, "");
    const sql = neon(process.env.DATABASE_URL!);
    await sql`
      INSERT INTO forge.agent_connections (
        workspace_id, label, base_url, connection_type, status, last_health_check_at, created_by
      )
      VALUES (
        ${account.workspaceId}::uuid, 'FORGE Private Agent Server',
        ${agentServerUrl}, 'agent_server', 'healthy', now(), ${user.id}::uuid
      )
      ON CONFLICT (workspace_id, connection_type)
      DO UPDATE SET
        base_url = EXCLUDED.base_url,
        status = 'healthy',
        last_health_check_at = now(),
        updated_at = now()
    `;
    return json({
      agentServerUrl,
      sessionApiKey,
      organizationId: account.organizationId,
      workspaceId: account.workspaceId,
      planCode: account.planCode,
      runtime: "isolated-user-sandbox",
      sessionLimitMinutes: 45,
      agentServerVersion: AGENT_SERVER_VERSION,
    });
  } catch {
    return json({ error: "Your private Agent Server did not start. Please retry." }, 503);
  }
}
