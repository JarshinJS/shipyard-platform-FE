"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { api } from "@/lib/api/client";
import { usePoll } from "@/lib/use-poll";
import { signOut, useAuth } from "./auth";
import { WorkerStatusProvider } from "./worker-status";

function ApiHealth() {
  const { data, error } = usePoll(
    async () => {
      const r = await api.GET("/readyz");
      return r.response.ok;
    },
    { intervalMs: 30000, shouldPoll: () => true },
  );
  const up = data === true && !error;
  const label = data === undefined && !error ? "Checking API" : up ? "API online" : "API unreachable";
  return (
    <span className="health" title={label}>
      <span className={`dot ${data === undefined && !error ? "" : up ? "dot-ready" : "dot-failed"}`} />
      <span className="health-label">{label}</span>
    </span>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const pathname = usePathname();
  const meta = session?.user.user_metadata as { user_name?: string; avatar_url?: string } | undefined;
  // The API's view of the user (GET /me); creates the user row on first visit.
  const { data: me } = usePoll(async () => {
    const { data, error } = await api.GET("/me");
    if (error) throw error;
    return data;
  });
  const name = me?.githubLogin ?? meta?.user_name ?? session?.user.email ?? "Account";

  return (
    <WorkerStatusProvider>
    <div className="shell">
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden>
            ◢
          </span>
          Shipyard
        </Link>
        <nav className="topnav">
          <Link href="/" className={pathname === "/" || pathname.startsWith("/projects") ? "active" : ""}>
            Projects
          </Link>
        </nav>
        <div className="topbar-right">
          <ApiHealth />
          <details className="menu">
            <summary className="avatar-btn" aria-label="Account menu">
              {meta?.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- avatar from GitHub, not worth image optimization
                <img src={meta.avatar_url} alt="" className="avatar" />
              ) : (
                <span className="avatar avatar-fallback">{name.slice(0, 1).toUpperCase()}</span>
              )}
            </summary>
            <div className="menu-pop">
              <div className="menu-head">
                <strong>{name}</strong>
                {(me?.email ?? session?.user.email) && (
                  <span className="muted small">{me?.email ?? session?.user.email}</span>
                )}
              </div>
              <button className="menu-item" onClick={() => void signOut()}>
                Sign out
              </button>
            </div>
          </details>
        </div>
      </header>
      <main className="page">{children}</main>
    </div>
    </WorkerStatusProvider>
  );
}
