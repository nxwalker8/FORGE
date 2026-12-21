-- FORGE application schema
-- Neon Managed Better Auth owns the neon_auth schema. Do not modify its tables.
-- This schema is private server-side application data; never expose it through a public Data API.

CREATE SCHEMA IF NOT EXISTS forge;

CREATE TABLE IF NOT EXISTS forge.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES neon_auth.organization(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  created_by uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, slug)
);
CREATE INDEX IF NOT EXISTS workspaces_organization_created_idx
  ON forge.workspaces (organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS forge.agent_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES forge.workspaces(id) ON DELETE CASCADE,
  label text NOT NULL,
  base_url text NOT NULL,
  credential_ciphertext text,
  credential_key_version integer,
  connection_type text NOT NULL DEFAULT 'agent_server'
    CHECK (connection_type IN ('agent_server', 'cloud')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'healthy', 'unavailable', 'disabled')),
  last_health_check_at timestamptz,
  created_by uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_connections_workspace_idx
  ON forge.agent_connections (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS forge.automation_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES forge.workspaces(id) ON DELETE CASCADE,
  connection_id uuid REFERENCES forge.agent_connections(id) ON DELETE SET NULL,
  upstream_automation_id text,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'paused', 'failed', 'archived')),
  schedule text,
  configuration jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, upstream_automation_id)
);
CREATE INDEX IF NOT EXISTS automation_links_workspace_status_idx
  ON forge.automation_links (workspace_id, status);

CREATE TABLE IF NOT EXISTS forge.usage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid REFERENCES forge.workspaces(id) ON DELETE SET NULL,
  user_id uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  quantity numeric(20,6) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  unit text NOT NULL DEFAULT 'run',
  provider text,
  model text,
  idempotency_key text UNIQUE,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS usage_events_user_time_idx
  ON forge.usage_events (user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS usage_events_workspace_time_idx
  ON forge.usage_events (workspace_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS forge.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL UNIQUE REFERENCES neon_auth.organization(id) ON DELETE CASCADE,
  plan_code text NOT NULL DEFAULT 'free',
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('trialing', 'active', 'past_due', 'canceled', 'incomplete', 'paused')),
  billing_provider text CHECK (billing_provider IN ('stripe', 'mobile_money', 'manual')),
  external_customer_id text,
  external_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS forge.user_preferences (
  user_id uuid PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  active_organization_id uuid REFERENCES neon_auth.organization(id) ON DELETE SET NULL,
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS forge.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES neon_auth.organization(id) ON DELETE SET NULL,
  actor_user_id uuid REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  action text NOT NULL,
  resource_type text,
  resource_id text,
  ip_hash text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_log_org_time_idx
  ON forge.audit_log (organization_id, created_at DESC);

COMMENT ON SCHEMA forge IS
  'FORGE application data. Access only through authenticated FORGE server services; do not expose directly to browser clients.';
