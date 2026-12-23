"use client";

import { useState, type ReactNode } from "react";
import { useWorkerRefresh, useWorkerStatus } from "@/components/worker-status";
import { api } from "@/lib/api/client";
import { absoluteTime, timeAgo } from "@/lib/format";
import { useNow, usePoll } from "@/lib/use-poll";

type Probe = "up" | "down" | "unreachable";

/** "down" means the API answered with an error, which is not the same as no answer at all. */
async function probe(path: "/healthz" | "/readyz"): Promise<Probe> {
  try {
    const { response } = await api.GET(path);
    return response.ok ? "up" : "down";
  } catch {
    return "unreachable";
  }
}

async function check() {
  const [process, ready] = await Promise.all([probe("/healthz"), probe("/readyz")]);
  return { process, ready, checkedAt: new Date() };
}

type Tone = "ok" | "warn" | "bad" | "unknown";
const toneDot: Record<Tone, string> = { ok: "dot-ready", warn: "sys-dot-warn", bad: "dot-failed", unknown: "" };

type Service = { name: string; tone: Tone; state: string; about: string; fix?: ReactNode };

function ServiceCard({ name, tone, state, about, fix }: Service) {
  return (
    <li className="panel">
      <div className="sys-service-head">
        <h2>{name}</h2>
        <span className="badge">
          <span className={`dot ${toneDot[tone]}`} aria-hidden />
          {state}
        </span>
      </div>
      <p className="muted">{about}</p>
      {fix && <p className="sys-fix">{fix}</p>}
    </li>
  );
}

export default function StatusPage() {
  const { data, reload } = usePoll(check, { intervalMs: 25_000, shouldPoll: () => true });
  const worker = useWorkerStatus();
  const refreshWorker = useWorkerRefresh();
  const now = useNow(10_000);
  const [checking, setChecking] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  async function checkNow() {
    setChecking(true);
    setAnnouncement("");
    await Promise.all([reload(), refreshWorker()]);
    setChecking(false);
    setAnnouncement("Status checked.");
  }

  const apiService: Service = {
    name: "API",
    ...(data === undefined
      ? { tone: "unknown", state: "Checking", about: "Asking the API whether it is running." }
      : data.process === "up"
        ? { tone: "ok", state: "Online", about: "The API process is running and answering requests." }
        : {
            tone: "bad",
            state: data.process === "down" ? "Error" : "Unreachable",
            about:
              data.process === "down"
                ? "The API answered with an error."
                : "No answer. The dashboard cannot load or change anything until the API is back.",
            fix: (
              <>
                A sleeping host can take a minute to wake up. Running it yourself? Start it with{" "}
                <code className="mono">pnpm --filter @shipyard/api dev</code> in the backend repo.
              </>
            ),
          }),
  };

  const database: Service = {
    name: "Database",
    ...(data === undefined
      ? { tone: "unknown", state: "Checking", about: "Asking the API whether it can reach its database." }
      : data.ready === "up"
        ? { tone: "ok", state: "Online", about: "The API can query its database." }
        : data.ready === "down"
          ? {
              tone: "bad",
              state: "Down",
              about: "The API is running but cannot reach its database, so projects and deployments fail to load.",
              fix: "Check that the database is running and that the API’s connection settings are right. The API logs show the error.",
            }
          : {
              tone: "unknown",
              state: "Unknown",
              about: "Only the API can check the database, and it is not answering.",
              fix: "Get the API back first.",
            }),
  };

  // The last worker answer is stale once the API or database stops answering.
  const known = data?.ready === "up" ? worker : undefined;
  const lastSeen = known?.lastSeenAt
    ? ` Last seen ${timeAgo(known.lastSeenAt, now)} (${absoluteTime(known.lastSeenAt)}).`
    : "";
  const builder: Service = {
    name: "Build worker",
    ...(!known
      ? {
          tone: "unknown",
          state: "Unknown",
          about: "The worker’s status comes through the API and database, and there is no answer yet.",
        }
      : known.online
        ? { tone: "ok", state: "Online", about: `Picks up queued deployments and builds them.${lastSeen}` }
        : {
            tone: "warn",
            state: "Offline",
            about: `Deployments stay queued until a worker starts.${lastSeen || " No worker has connected yet."}`,
            fix: (
              <>
                Start it with <code className="mono">pnpm --filter @shipyard/worker dev</code> in the backend repo.
              </>
            ),
          }),
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Status</h1>
          <p className="muted">What Shipyard needs to load and build your projects.</p>
        </div>
        <div className="sys-check">
          {data && <span className="muted small">Last checked {data.checkedAt.toLocaleTimeString()}</span>}
          <button type="button" className="btn" onClick={() => void checkNow()} disabled={checking}>
            {checking ? "Checking…" : "Check now"}
          </button>
        </div>
      </div>
      <p className="sys-sr-only" aria-live="polite">
        {announcement}
      </p>
      <ul className="sys-services">
        {[apiService, database, builder].map((s) => (
          <ServiceCard key={s.name} {...s} />
        ))}
      </ul>
    </>
  );
}
