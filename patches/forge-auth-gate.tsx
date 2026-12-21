import React from "react";
import { createAuthClient } from "@neon/neon-js/auth";

const authUrl = import.meta.env.VITE_NEON_AUTH_URL;
const authClient = authUrl ? createAuthClient(authUrl) : null;

type AuthState = "loading" | "signed-out" | "signed-in" | "unavailable";

export function ForgeAuthGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AuthState>("loading");
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!authClient) {
      setState("unavailable");
      return;
    }
    let active = true;
    authClient
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setEmail(data?.user?.email ?? "");
        setState(data?.session && data?.user ? "signed-in" : "signed-out");
      })
      .catch(() => {
        if (active) {
          setError("We could not verify your session. Check your connection and try again.");
          setState("signed-out");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const signInWithGoogle = async () => {
    if (!authClient) return;
    setSubmitting(true);
    setError("");
    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL: window.location.origin,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Google sign-in could not be started.");
      setSubmitting(false);
    }
  };

  const signOut = async () => {
    if (!authClient) return;
    try {
      await authClient.signOut();
      setEmail("");
      setState("signed-out");
    } catch {
      setError("Sign-out failed. Please try again.");
    }
  };

  if (state === "loading") {
    return (
      <main className="min-h-screen grid place-items-center bg-[#f7faf7] text-[#14532d]">
        <div className="text-sm font-medium">Preparing your FORGE workspace…</div>
      </main>
    );
  }

  if (state === "unavailable") {
    return (
      <main className="min-h-screen grid place-items-center bg-[#f7faf7] px-6 text-[#173b29]">
        <section className="w-full max-w-md rounded-3xl border border-[#dce8dd] bg-white p-8 shadow-xl">
          <h1 className="text-3xl font-bold tracking-tight">FORGE</h1>
          <p className="mt-3 text-sm text-[#55705e]">Sign-in is not configured for this deployment.</p>
          <p className="mt-5 text-xs text-[#718579]">Set VITE_NEON_AUTH_URL in the deployment environment and redeploy.</p>
        </section>
      </main>
    );
  }

  if (state === "signed-in") {
    return (
      <>
        <div className="fixed right-4 top-3 z-[100] flex items-center gap-3 rounded-full border border-[#dce8dd] bg-white/95 px-3 py-2 text-xs text-[#355b42] shadow-sm backdrop-blur">
          <span className="max-w-[180px] truncate">{email}</span>
          <button type="button" onClick={signOut} className="font-semibold text-[#14532d] hover:underline">Sign out</button>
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
        <p className="mt-3 text-sm leading-6 text-[#607767]">Sign in to access your workspace, agents, projects and automations.</p>
        <button
          type="button"
          disabled={submitting}
          onClick={signInWithGoogle}
          className="mt-8 flex w-full items-center justify-center gap-3 rounded-xl bg-[#14532d] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#166534] disabled:cursor-wait disabled:opacity-60"
        >
          <span className="grid h-5 w-5 place-items-center rounded bg-white text-xs font-black text-[#14532d]">G</span>
          {submitting ? "Redirecting to Google…" : "Continue with Google"}
        </button>
        {error ? <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
        <p className="mt-6 text-center text-xs leading-5 text-[#829287]">By continuing, you agree to use FORGE responsibly and protect any credentials you connect.</p>
      </section>
    </main>
  );
}
