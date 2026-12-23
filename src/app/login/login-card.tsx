"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth";
import { getSupabase } from "@/lib/supabase";
import { safeNext } from "./safe-next";

export function LoginCard() {
  const { session, ready } = useAuth();
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ready && session) router.replace(next);
  }, [ready, session, router, next]);

  // Coming back from GitHub with the Back button restores this page as it was left.
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => {
      if (e.persisted) setPending(false);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  async function signIn() {
    setPending(true);
    setError(null);
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    try {
      const { error } = await getSupabase().auth.signInWithOAuth({ provider: "github", options: { redirectTo } });
      if (error) throw error;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the GitHub sign-in.");
      setPending(false);
    }
  }

  return (
    <div className="login-card">
      <div className="brand brand-lg">
        <span className="brand-mark" aria-hidden>◢</span>
        Shipyard
      </div>
      <h1>Deploy from GitHub in one click</h1>
      <p className="muted">Connect a repository, push, and get a live URL. Sign in to see your projects.</p>
      <button className="btn btn-primary btn-lg btn-block" onClick={() => void signIn()} disabled={pending}>
        <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
          <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
        </svg>
        {pending ? "Redirecting to GitHub…" : "Continue with GitHub"}
      </button>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
