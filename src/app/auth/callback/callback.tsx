"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth";
import { safeNext } from "../../login/safe-next";

// supabase-js exchanges the ?code= on load (PKCE). We only wait for the session.
export function Callback() {
  const { session, ready } = useAuth();
  const params = useSearchParams();
  const router = useRouter();
  const target = safeNext(params.get("next"));
  // supabase-js finishes the code exchange before `ready`, so no session then means it failed.
  const failure =
    params.get("error_description") ?? (ready && !session ? "Sign-in did not finish. Please try again." : null);

  useEffect(() => {
    if (ready && session) router.replace(target);
  }, [ready, session, router, target]);

  return (
    <div className="center-screen stack-center">
      {failure ? (
        <>
          <p className="field-error" role="alert">{failure}</p>
          <Link href={`/login?next=${encodeURIComponent(target)}`} className="btn btn-ghost">Back to sign in</Link>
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
