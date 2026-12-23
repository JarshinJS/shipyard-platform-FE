"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/api/client";
import { usePoll } from "@/lib/use-poll";
import { signOut, useAuth } from "./auth";
import { useWorkerStatus, WorkerStatusProvider } from "./worker-status";

/** No answer after this long usually means a sleeping host is starting. */
const SLOW_MS = 5000;

function useApiHealth() {
  const [slow, setSlow] = useState(false);
  const { data, error } = usePoll(
    async () => {
      const timer = setTimeout(() => setSlow(true), SLOW_MS);
      try {
        // 503 with a JSON body: the API answers but its database does not.
        return (await api.GET("/readyz")).response.ok;
      } finally {
        clearTimeout(timer);
        setSlow(false);
      }
    },
    { intervalMs: 30000, shouldPoll: () => true },
  );
  const state = error ? "unreachable" : data === undefined ? "checking" : data ? "up" : "database-down";
  return { state, waking: slow || state === "unreachable" } as const;
}

const apiLabels = {
  checking: ["Checking API", ""],
  up: ["API online", "dot-ready"],
  "database-down": ["Database down", "dot-failed"],
  unreachable: ["API unreachable", "dot-failed"],
} as const;

function StatusLink({ api: state }: { api: keyof typeof apiLabels }) {
  const worker = useWorkerStatus();
  // A worker answer from before the API or database went away says nothing about now.
  const known = state === "up" ? worker : undefined;
  const [apiLabel, apiDot] = apiLabels[state];
  const workerLabel = !known ? "Worker unknown" : known.online ? "Worker online" : "Worker offline";
  const workerDot = !known ? "" : known.online ? "dot-ready" : "sys-dot-warn";
  const label = `${apiLabel}, ${workerLabel.toLowerCase()}. Open status page`;
  return (
    <Link href="/status" className="health sys-health" title={label} aria-label={label}>
      <span className={`dot ${apiDot}`} />
      <span className="health-label">{apiLabel}</span>
      <span className={`dot ${workerDot}`} />
      <span className="health-label">{workerLabel}</span>
    </Link>
  );
}

function AccountMenu() {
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
  const email = me?.email ?? session?.user.email;

  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState(pathname);
  if (openedOn !== pathname) {
    setOpenedOn(pathname);
    setOpen(false);
  }
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const popId = useId();

  useLayoutEffect(() => () => setOpen(false), []);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (root.current?.contains(document.activeElement)) button.current?.focus();
      setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div className="menu sys-menu" ref={root}>
      <button
        type="button"
        ref={button}
        className="sys-avatar-btn"
        aria-label="Account menu"
        aria-expanded={open}
        aria-controls={popId}
        onClick={() => setOpen((v) => !v)}
      >
        {meta?.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- avatar from GitHub, not worth image optimization
          <img src={meta.avatar_url} alt="" className="avatar" />
        ) : (
          <span className="avatar avatar-fallback">{name.slice(0, 1).toUpperCase()}</span>
        )}
      </button>
      <div className="menu-pop" id={popId} hidden={!open}>
        <div className="menu-head">
          <strong className="truncate">{name}</strong>
          {email && <span className="muted small truncate">{email}</span>}
        </div>
        <Link href="/account" className="menu-item" onClick={() => setOpen(false)}>
          Account
        </Link>
        <button type="button" className="menu-item" onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const health = useApiHealth();
  const mainId = useId();
  const nav = [
    { href: "/", label: "Projects", active: pathname === "/" || /^\/(projects|new|deployments)(\/|$)/.test(pathname) },
    { href: "/status", label: "Status", active: pathname === "/status" },
  ];

  return (
    <WorkerStatusProvider>
      <div className="shell">
        <a href={`#${mainId}`} className="sys-skip">
          Skip to content
        </a>
        <header className="topbar sys-topbar">
          <Link href="/" className="brand">
            <span className="brand-mark" aria-hidden>
              ◢
            </span>
            Shipyard
          </Link>
          <nav className="topnav" aria-label="Main">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={item.active ? "active" : ""}
                aria-current={item.active ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="topbar-right">
            <StatusLink api={health.state} />
            <AccountMenu />
          </div>
        </header>
        <div role="status">
          {health.waking && <p className="sys-waking">Waking up the API. This can take a minute.</p>}
        </div>
        <main className="page sys-main" id={mainId} tabIndex={-1}>
          {children}
        </main>
      </div>
    </WorkerStatusProvider>
  );
}
