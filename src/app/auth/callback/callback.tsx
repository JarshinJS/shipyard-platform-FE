"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth";

// supabase-js exchanges the ?code= on load (PKCE). We only wait for the session.
export function Callback() {
  const { session, ready } = useAuth();
  const params = useSearchParams();
  const router = useRouter();
  const next = params.get("next");
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const oauthError = params.get("error_description");

  useEffect(() => {
    if (ready && session) router.replace(target);
  }, [ready, session, router, target]);

  return (
    <div className="center-screen stack-center">
      {oauthError ? (
        <>
          <p className="field-error">{oauthError}</p>
          <Link href="/login" className="btn btn-ghost">Back to sign in</Link>
        </>
      ) : (
        <>
          <span className="spinner" />
          <p className="muted">Signing you in…</p>
        </>
      )}
    </div>
  );
}
