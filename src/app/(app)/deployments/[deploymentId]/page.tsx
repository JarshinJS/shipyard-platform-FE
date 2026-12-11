"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { StatusBadge, StatusPipeline, failureLabel } from "@/components/status";
import { CopyButton, ErrorBanner, Skeleton } from "@/components/ui";
import { api, errorMessage, isTerminal } from "@/lib/api/client";
import { absoluteTime, duration, shortSha, timeAgo } from "@/lib/format";
import { useNow, usePoll } from "@/lib/use-poll";

const hints: Record<string, string> = {
  queued: "Waiting for a build worker to pick this up. If it stays here, check that a worker is running.",
  building: "Installing dependencies and running the build in an isolated container.",
  uploading: "Uploading the build output.",
};

export default function DeploymentPage() {
  const { deploymentId } = useParams<{ deploymentId: string }>();
  const now = useNow(1000);
  const dep = usePoll(
    async () => {
      const { data, error } = await api.GET("/deployments/{deploymentId}", { params: { path: { deploymentId } } });
      if (error) throw error;
      return data;
    },
    { intervalMs: 2000, shouldPoll: (d) => !isTerminal(d.status) },
  );
  if (dep.error) return <ErrorBanner message={errorMessage(dep.error, "Could not load this deployment.")} onRetry={() => void dep.reload()} />;
  if (!dep.data) return <Skeleton rows={4} />;
  const d = dep.data;
  const running = !isTerminal(d.status);

  const timeline = [
    { label: "Queued", at: d.queuedAt },
    { label: "Build started", at: d.startedAt },
    { label: "Upload started", at: d.uploadedAt },
    { label: d.status === "ready" ? "Ready" : d.status === "failed" ? "Failed" : d.status === "canceled" ? "Canceled" : "Finished", at: d.finishedAt },
  ];

  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Projects</Link>
        <span aria-hidden>/</span>
        <ProjectCrumb projectId={d.projectId} />
        <span aria-hidden>/</span>
        <span className="mono">{d.id.slice(0, 8)}</span>
      </nav>

      <div className="page-head">
        <div>
          <h1 className="h-with-badge">Deployment <StatusBadge status={d.status} /></h1>
          <p className="muted small">
            Created {timeAgo(d.createdAt, now)}
            {d.branch && <> · ⎇ {d.branch}</>}
            {d.commitSha && <> · <span className="mono">{shortSha(d.commitSha)}</span></>}
          </p>
        </div>
        <CopyButton value={d.id} label="Copy ID" />
      </div>

      <section className={`panel ${running ? "panel-live" : ""}`}>
        <StatusPipeline deployment={d} />
        {running && <p className="hint"><span className="spinner spinner-sm" /> {hints[d.status]}</p>}
        {d.status === "failed" && (
          <div className="banner banner-error">
            <div>
              <strong>{failureLabel(d.failureKind) ?? "Failed"}</strong>
              {d.failureMessage && <pre className="failure">{d.failureMessage}</pre>}
              {d.failureKind === "build" && <p className="small">This is a problem in the project’s build. Fix it and deploy again.</p>}
              {d.failureKind === "infra" && <p className="small">Shipyard retried this up to 3 times. Deploying again usually works.</p>}
            </div>
          </div>
        )}
      </section>

      <div className="grid-2 section">
        <section className="panel">
          <h2>Timeline</h2>
          <ol className="timeline">
            {timeline.map((t, i) => {
              const next = timeline.slice(i + 1).find((x) => x.at)?.at ?? (running ? null : d.finishedAt);
              const took = t.at && i < timeline.length - 1 ? duration(t.at, next, now) : null;
              return (
                <li key={t.label} className={t.at ? "done" : "todo"}>
                  <span className="tl-label">{t.label}</span>
                  <span className="muted small" title={t.at ? absoluteTime(t.at) : undefined}>
                    {t.at ? timeAgo(t.at, now) : "—"}
                    {took && <> · {took}</>}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="muted small">Total: {duration(d.queuedAt, d.finishedAt, now) ?? "—"}</p>
        </section>

        <section className="panel">
          <h2>Build logs</h2>
          <div className="logs-placeholder">
            <p className="muted">Live build logs are coming soon.</p>
            <p className="muted small">This page updates on its own while the build runs.</p>
          </div>
        </section>
      </div>
    </>
  );
}

function ProjectCrumb({ projectId }: { projectId: string }) {
  const { data } = usePoll(async () => {
    const { data, error } = await api.GET("/projects/{projectId}", { params: { path: { projectId } } });
    if (error) throw error;
    return data;
  });
  return <Link href={`/projects/${projectId}`}>{data?.name ?? "Project"}</Link>;
}
