"use client";

import { useState } from "react";
import { signOut, useAuth } from "@/components/auth";
import { CopyButton, ErrorBanner, Skeleton } from "@/components/ui";
import { api, errorMessage } from "@/lib/api/client";
import { usePoll } from "@/lib/use-poll";

export default function AccountPage() {
  const { session } = useAuth();
  const { data: me, error, loading, reload } = usePoll(async () => {
    const { data, error } = await api.GET("/me");
    if (error) throw error;
    return data;
  });
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const meta = session?.user.user_metadata as { user_name?: string; avatar_url?: string } | undefined;
  const login = me?.githubLogin ?? meta?.user_name;
  const email = me?.email ?? session?.user.email;
  const id = me?.id ?? session?.user.id;
  const since = me?.createdAt ?? session?.user.created_at;

  async function leave() {
    setSigningOut(true);
    setSignOutError(null);
    try {
      await signOut();
    } catch (e) {
      setSignOutError(errorMessage(e, "Could not sign out."));
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Account</h1>
          <p className="muted">You sign in with GitHub.</p>
        </div>
      </div>

      {error ? <ErrorBanner message={errorMessage(error, "Could not load your account.")} onRetry={() => void reload()} /> : null}

      {loading ? (
        <Skeleton rows={3} />
      ) : (
        <div className="panel sys-account">
          <div className="sys-account-head">
            {meta?.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- avatar from GitHub, not worth image optimization
              <img src={meta.avatar_url} alt="" className="avatar sys-avatar-lg" />
            ) : (
              <span className="avatar avatar-fallback sys-avatar-lg" aria-hidden>
                {(login ?? email ?? "?").slice(0, 1).toUpperCase()}
              </span>
            )}
            <strong>{login ?? email ?? "Your account"}</strong>
          </div>
          <dl className="sys-facts">
            <dt>GitHub login</dt>
            <dd>{login ?? "Not available"}</dd>
            <dt>Email</dt>
            <dd>{email ?? "Not available"}</dd>
            <dt>Member since</dt>
            <dd>{since ? new Date(since).toLocaleDateString(undefined, { dateStyle: "long" }) : "Not available"}</dd>
            <dt>User ID</dt>
            <dd>
              <code className="mono">{id}</code>
              {id && <CopyButton value={id} />}
            </dd>
          </dl>
          {signOutError && <p className="field-error" role="alert">{signOutError}</p>}
          <div>
            <button type="button" className="btn" onClick={() => void leave()} disabled={signingOut}>
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
