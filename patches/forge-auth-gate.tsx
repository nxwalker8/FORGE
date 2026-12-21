import React from "react";
import { createAuthClient } from "@neon/neon-js/auth";
import {
  setActiveSelection,
  setRegisteredBackends,
} from "#/api/backend-registry/active-store";
import type { Backend } from "#/api/backend-registry/types";

const authUrl = import.meta.env.VITE_NEON_AUTH_URL;
const authClient = authUrl ? createAuthClient(authUrl) : null;
const googleEnabled = import.meta.env.VITE_GOOGLE_OAUTH_ENABLED === "true";

type AuthState =
  | "loading"
  | "signed-out"
  | "provisioning"
  | "signed-in"
  | "workspace-error"
  | "unavailable";

function clearForgeBackends() {
  setRegisteredBackends([]);
  setActiveSelection(null);
}

async function provisionPrivateWorkspace() {
  const response = await fetch("/api/agent", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof payload.error === "string"
        ? payload.error
        : "FORGE could not start your private workspace.",
    );
  }

  const backend: Backend = {
    id: "forge-agent",
    name: "FORGE Private Workspace",
    host: payload.agentServerUrl,
    apiKey: payload.sessionApiKey,
    kind: "local",
  };
  setRegisteredBackends([backend]);
  setActiveSelection({ backendId: backend.id, orgId: null });
  return payload;
}

export function ForgeAuthGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AuthState>("loading");
  const [email, setEmail] = React.useState("");
  const [planCode, setPlanCode] = React.useState("free");
  const [name, setName] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [verificationPending, setVerificationPending] = React.useState(false);
  const [mode, setMode] = React.useState<"sign-in" | "sign-up">("sign-in");
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const checkSession = React.useCallback(async () => {
    if (!authClient) {
      setState("unavailable");
      return;
    }
    const result = await authClient.getSession();
    if (result.error) throw new Error(result.error.message || "Session verification failed.");
    if (!result.data?.user || !result.data?.session) {
      clearForgeBackends();
      setPlanCode("free");
      setState("signed-out");
      return;
    }
    setEmail(result.data.user.email ?? "");
    setState("provisioning");
    const workspace = await provisionPrivateWorkspace();
    setPlanCode(typeof workspace.planCode === "string" ? workspace.planCode : "free");
    setState("signed-in");
  }, []);

  React.useEffect(() => {
    let active = true;
    if (!authClient) {
      setState("unavailable");
      return () => {
        active = false;
      };
    }
    checkSession().catch((cause) => {
      if (!active) return;
      setError(cause instanceof Error ? cause.message : "Your workspace could not be prepared.");
      setState("workspace-error");
    });
    return () => {
      active = false;
    };
  }, [checkSession]);

  const submitEmailAuth = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!authClient) return;
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      if (mode === "sign-up") {
        const result = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
          callbackURL: window.location.origin,
        });
        if (result.error) throw new Error(result.error.message || "Account creation failed.");
        setVerificationPending(true);
        setNotice("A one-time verification code was sent to your email. Enter it below to activate your account.");
      } else {
        const result = await authClient.signIn.email({
          email: email.trim(),
          password,
          callbackURL: window.location.origin,
          rememberMe: true,
        });
        if (result.error) throw new Error(result.error.message || "Sign-in failed.");
        setState("provisioning");
        await checkSession();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Authentication failed. Please try again.");
      setState((current) => current === "provisioning" ? "workspace-error" : current);
    } finally {
      setSubmitting(false);
    }
  };

  const verifyEmailOtp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!authClient) return;
    setSubmitting(true);
    setError("");
    try {
      const result = await authClient.emailOtp.verifyEmail({ email: email.trim(), otp: otp.trim() });
      if (result.error) throw new Error(result.error.message || "Email verification failed.");
      setVerificationPending(false);
      setOtp("");
      setNotice("Email verified. Preparing your private FORGE workspace…");
      await checkSession();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That verification code could not be accepted.");
    } finally {
      setSubmitting(false);
    }
  };

  const resendVerificationCode = async () => {
    if (!authClient || !email.trim()) {
      setError("Enter your email address first.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: "email-verification",
      });
      if (result.error) throw new Error(result.error.message || "Could not send a verification code.");
      setVerificationPending(true);
      setNotice("A new verification code has been sent to your email.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send a verification code.");
    } finally {
      setSubmitting(false);
    }
  };

  const signInWithGoogle = async () => {
    if (!authClient || !googleEnabled) return;
    setSubmitting(true);
    setError("");
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: window.location.origin,
      });
      if (result.error) throw new Error(result.error.message || "Google sign-in failed.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Google sign-in could not be started.");
      setSubmitting(false);
    }
  };

  const retryWorkspace = async () => {
    setSubmitting(true);
    setError("");
    try {
      await checkSession();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your workspace could not be prepared.");
      setState("workspace-error");
    } finally {
      setSubmitting(false);
    }
  };

  const signOut = async () => {
    if (!authClient) return;
    setSubmitting(true);
    try {
      await authClient.signOut();
      clearForgeBackends();
      setEmail("");
      setPassword("");
      setState("signed-out");
    } catch {
      setError("Sign-out failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (state === "loading" || state === "provisioning") {
    return (
      <main className="min-h-screen grid place-items-center bg-[#f7faf7] px-6 text-[#14532d]">
        <div className="rounded-2xl border border-[#dce8dd] bg-white px-8 py-7 text-center shadow-sm">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-[#dce8dd] border-t-[#14532d]" />
          <p className="text-sm font-semibold">
            {state === "provisioning" ? "Starting your private FORGE workspace…" : "Checking your FORGE account…"}
          </p>
          <p className="mt-2 text-xs text-[#718579]">Your files and agent environment are isolated from other users.</p>
        </div>
      </main>
    );
  }

  if (state === "unavailable") {
    return (
      <main className="min-h-screen grid place-items-center bg-[#f7faf7] px-6 text-[#173b29]">
        <section className="w-full max-w-md rounded-3xl border border-[#dce8dd] bg-white p-8 shadow-xl">
          <h1 className="text-3xl font-bold tracking-tight">FORGE</h1>
          <p className="mt-3 text-sm text-[#55705e]">Account sign-in is not configured for this deployment.</p>
          <p className="mt-5 text-xs text-[#718579]">Set VITE_NEON_AUTH_URL and redeploy the web application.</p>
        </section>
      </main>
    );
  }

  if (state === "workspace-error") {
    return (
      <main className="min-h-screen grid place-items-center bg-[#f7faf7] px-6 py-12 text-[#173b29]">
        <section className="w-full max-w-md rounded-3xl border border-[#dce8dd] bg-white p-8 shadow-xl">
          <h1 className="text-3xl font-bold tracking-tight">FORGE</h1>
          <p className="mt-3 text-sm text-[#55705e]">Your account is signed in, but your private workspace could not start.</p>
          {error ? <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
          <button type="button" disabled={submitting} onClick={retryWorkspace} className="mt-6 w-full rounded-xl bg-[#14532d] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">Retry workspace</button>
          <button type="button" disabled={submitting} onClick={signOut} className="mt-3 w-full rounded-xl border border-[#dce8dd] px-5 py-3 text-sm font-semibold text-[#14532d]">Sign out</button>
        </section>
      </main>
    );
  }

  if (state === "signed-in") {
    return (
      <>
        <div className="fixed right-4 top-3 z-[100] flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-full border border-[#dce8dd] bg-white/95 px-3 py-2 text-xs text-[#355b42] shadow-sm backdrop-blur">
          <span className="rounded-full bg-[#edf7ed] px-2 py-1 font-semibold capitalize text-[#245b31]">{planCode} plan</span>
          <span className="max-w-[180px] truncate">{email}</span>
          <button type="button" disabled={submitting} onClick={signOut} className="font-semibold text-[#14532d] hover:underline">Sign out</button>
        </div>
        {children}
      </>
    );
  }

  return (
    <main className="min-h-screen grid place-items-center bg-[#f7faf7] px-6 py-12 text-[#173b29]">
      <section className="w-full max-w-md rounded-3xl border border-[#dce8dd] bg-white p-8 shadow-xl sm:p-10">
        <div className="mb-8 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8f2e8] text-2xl font-black text-[#14532d]">F</div>
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#6d8a73]">Your AI work platform</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight">Welcome to FORGE</h1>
        <p className="mt-3 text-sm leading-6 text-[#607767]">Create an account or sign in to access your private agent workspace, projects and automations.</p>
        <div className="mt-7 grid grid-cols-2 rounded-xl bg-[#edf4ed] p-1 text-sm font-semibold">
          <button type="button" onClick={() => { setMode("sign-in"); setError(""); setNotice(""); }} className={mode === "sign-in" ? "rounded-lg bg-white px-3 py-2 text-[#14532d] shadow-sm" : "rounded-lg px-3 py-2 text-[#66806d]"}>Sign in</button>
          <button type="button" onClick={() => { setMode("sign-up"); setError(""); setNotice(""); }} className={mode === "sign-up" ? "rounded-lg bg-white px-3 py-2 text-[#14532d] shadow-sm" : "rounded-lg px-3 py-2 text-[#66806d]"}>Create account</button>
        </div>
        {verificationPending ? (
          <form onSubmit={verifyEmailOtp} className="mt-5 space-y-3">
            <p className="rounded-xl bg-[#edf7ed] p-3 text-sm text-[#245b31]">Enter the verification code sent to {email}.</p>
            <label className="block text-sm font-medium text-[#355b42]">
              Verification code
              <input required inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={otp} onChange={(event) => setOtp(event.target.value)} className="mt-1 w-full rounded-xl border border-[#dce8dd] px-4 py-3 text-center text-lg tracking-[0.3em] outline-none focus:border-[#4d8b5f]" />
            </label>
            <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#14532d] px-5 py-3.5 text-sm font-semibold text-white disabled:opacity-60">{submitting ? "Verifying…" : "Verify email"}</button>
            <button type="button" disabled={submitting} onClick={resendVerificationCode} className="w-full rounded-xl border border-[#dce8dd] px-5 py-3 text-sm font-semibold text-[#14532d]">Resend code</button>
          </form>
        ) : (
        <form onSubmit={submitEmailAuth} className="mt-5 space-y-3">
          {mode === "sign-up" ? (
            <label className="block text-sm font-medium text-[#355b42]">
              Full name
              <input required value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" className="mt-1 w-full rounded-xl border border-[#dce8dd] px-4 py-3 outline-none focus:border-[#4d8b5f]" />
            </label>
          ) : null}
          <label className="block text-sm font-medium text-[#355b42]">
            Email address
            <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className="mt-1 w-full rounded-xl border border-[#dce8dd] px-4 py-3 outline-none focus:border-[#4d8b5f]" />
          </label>
          <label className="block text-sm font-medium text-[#355b42]">
            Password
            <input required minLength={8} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "sign-up" ? "new-password" : "current-password"} className="mt-1 w-full rounded-xl border border-[#dce8dd] px-4 py-3 outline-none focus:border-[#4d8b5f]" />
          </label>
          <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#14532d] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#166534] disabled:cursor-wait disabled:opacity-60">
            {submitting ? "Please wait…" : mode === "sign-up" ? "Create FORGE account" : "Sign in to FORGE"}
          </button>
          {mode === "sign-in" ? (
            <button type="button" disabled={submitting} onClick={resendVerificationCode} className="w-full text-xs font-semibold text-[#55705e] hover:underline">Resend email verification code</button>
          ) : null}
        </form>
        )}
        {googleEnabled ? (
          <>
            <div className="my-5 flex items-center gap-3 text-xs text-[#91a095]"><span className="h-px flex-1 bg-[#e5ece6]" /><span>OR</span><span className="h-px flex-1 bg-[#e5ece6]" /></div>
            <button type="button" disabled={submitting} onClick={signInWithGoogle} className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#dce8dd] bg-white px-5 py-3.5 text-sm font-semibold text-[#244a31] transition hover:bg-[#f7faf7] disabled:cursor-wait disabled:opacity-60">
              <span className="grid h-5 w-5 place-items-center rounded bg-white text-xs font-black text-[#14532d]">G</span>
              {submitting ? "Redirecting to Google…" : "Continue with Google"}
            </button>
          </>
        ) : (
          <p className="mt-4 text-xs leading-5 text-[#829287]">Google sign-in is being prepared for production. Email verification is enabled for account security.</p>
        )}
        {notice ? <p role="status" className="mt-4 rounded-lg bg-[#edf7ed] p-3 text-sm text-[#245b31]">{notice}</p> : null}
        {error ? <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
        <p className="mt-6 text-center text-xs leading-5 text-[#829287]">Each account receives its own isolated FORGE execution environment. Use your own model provider credentials in Settings.</p>
      </section>
    </main>
  );
}
