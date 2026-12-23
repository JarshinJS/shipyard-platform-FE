"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { CancelButton } from "@/components/cancel-button";
import { LogViewer } from "@/components/log-viewer";
import { PromoteButton } from "@/components/promote-button";
import { StatusBadge, StatusPipeline, failureLabel } from "@/components/status";
import { CopyButton, ErrorBanner, Skeleton } from "@/components/ui";
import { WorkerOfflineNotice } from "@/components/worker-status";
import { api, errorMessage, isTerminal, type Deployment, type Project } from "@/lib/api/client";
import { absoluteTime, duration, shortSha, timeAgo } from "@/lib/format";
import { useNow, usePoll } from "@/lib/use-poll";

const hints: Record<string, string> = {
  queued: "Waiting for a build worker to pick this up.",
  building: "Installing dependencies and running the build in an isolated container.",
  uploading: "Uploading the build output.",
};

const failureHelp: Record<NonNullable<Deployment["failureKind"]>, string> = {
  build: "This is a problem in the project’s build, so it is not retried. Fix it and deploy again.",
  timeout: "The build ran past the time limit and was stopped. Timeouts are not retried. Make the build faster, then deploy again.",
  infra: "This was a problem on Shipyard’s side, not in your code. All 3 attempts failed. Deploying again may work.",
  canceled_by_system: "Shipyard stopped this deployment and does not retry it. You can deploy again.",
};

const triggerLabels: Record<Deployment["trigger"], string> = {
  manual: "Manual",
  push: "Push",
  pull_request: "Pull request",
};

export default function DeploymentPage() {
  const { deploymentId } = useParams<{ deploymentId: string }>();
  return <DeploymentView key={deploymentId} deploymentId={deploymentId} />;
}

/** Whether production points to this deployment. False if that cannot be loaded: it only drives a badge and a button. */
async function servesProduction(d: Deployment): Promise<boolean> {
  try {
    const { data } = await api.GET("/projects/{projectId}/aliases", { params: { path: { projectId: d.projectId } } });
    return !!data?.items.some((a) => a.kind === "production" && a.deploymentId === d.id);
  } catch {
    return false;
  }
}

function DeploymentView({ deploymentId }: { deploymentId: string }) {
  const { data, error, reload } = usePoll(
    async () => {
      const { data, error } = await api.GET("/deployments/{deploymentId}", { params: { path: { deploymentId } } });
      if (error) throw error;
      // Only a ready deployment can have an alias.
      return { deployment: data, isProduction: data.status === "ready" && (await servesProduction(data)) };
    },
    { intervalMs: 2000, shouldPoll: ({ deployment }) => !isTerminal(deployment.status) },
  );
  if (!data) {
    return error ? (
      <ErrorBanner message={errorMessage(error, "Could not load this deployment.")} onRetry={() => void reload()} />
    ) : (
      <Skeleton rows={4} />
    );
  }
  return (
    <DeploymentDetails
      deployment={data.deployment}
      isProduction={data.isProduction}
      reload={reload}
      notice={
        !!error && (
          <div className="banner banner-warn" role="alert">
            <span>Could not refresh this page, so it may be out of date. {errorMessage(error)}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void reload()}>Retry</button>
          </div>
        )
      }
    />
  );
}

function DeploymentDetails({
  deployment: d,
  isProduction,
  reload,
  notice,
}: {
  deployment: Deployment;
  isProduction: boolean;
  reload: () => Promise<unknown>;
  notice: ReactNode;
}) {
  const now = useNow(1000);
  const { data: project } = usePoll(async () => {
    const { data, error } = await api.GET("/projects/{projectId}", { params: { path: { projectId: d.projectId } } });
    if (error) throw error;
    return data;
  });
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
        <Link href={`/projects/${d.projectId}`} className="truncate">{project?.name ?? "Project"}</Link>
        <span aria-hidden>/</span>
        <span className="mono">{d.id.slice(0, 8)}</span>
      </nav>

      {notice}

      <div className="page-head">
        <div>
          <h1 className="h-with-badge dep-title">
            Deployment <StatusBadge status={d.status} />
            {isProduction && <span className="badge dep-badge-production">Production</span>}
          </h1>
          <p className="muted small" title={absoluteTime(d.createdAt)}>Created {timeAgo(d.createdAt, now)}</p>
        </div>
        <div className="dep-actions">
          <CopyButton value={d.id} label="Copy ID" />
          <CancelButton deployment={d} onDone={reload} />
          <PromoteButton deployment={d} isProduction={isProduction} onDone={() => void reload()} />
          {!running && <DeployAgain deployment={d} project={project} />}
          {d.url && <a className="btn btn-primary" href={d.url} target="_blank" rel="noreferrer">Visit ↗</a>}
        </div>
      </div>

      {d.status === "queued" && <WorkerOfflineNotice />}

      <section className={`panel ${running ? "panel-live" : ""}`} aria-label="Progress">
        <StatusPipeline deployment={d} />
        {running && <p className="hint"><span className="spinner spinner-sm" aria-hidden /> {hints[d.status]}</p>}
        {d.status === "failed" && (
          <div className="banner banner-error">
            <div>
              <strong>{failureLabel(d.failureKind) ?? "Failed"}</strong>
              {d.failureMessage && <pre className="failure">{d.failureMessage}</pre>}
              {d.failureKind && <p className="small">{failureHelp[d.failureKind]}</p>}
            </div>
          </div>
        )}
        {d.status === "canceled" && <p className="hint">This deployment was canceled before it finished. Your live URLs did not change.</p>}
      </section>

      <div className="section">
        <LogViewer deploymentId={d.id} status={d.status} />
      </div>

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
          <h2>Details</h2>
          <SourceDetails deployment={d} repoUrl={project?.repoUrl ?? null} />
        </section>
      </div>
    </>
  );
}

function SourceDetails({ deployment: d, repoUrl }: { deployment: Deployment; repoUrl: string | null }) {
  const github = repoUrl?.startsWith("https://github.com/") ? repoUrl.replace(/\/$/, "").replace(/\.git$/, "") : null;
  const link = (path: string, text: string) =>
    github ? <a className="link" href={`${github}/${path}`} target="_blank" rel="noreferrer">{text} ↗</a> : text;
  return (
    <dl className="dep-details">
      <div><dt>Trigger</dt><dd>{triggerLabels[d.trigger]}</dd></div>
      {d.prNumber !== null && <div><dt>Pull request</dt><dd>{link(`pull/${d.prNumber}`, `#${d.prNumber}`)}</dd></div>}
      <div>
        <dt>Branch</dt>
        <dd className="mono">{d.branch ? link(`tree/${d.branch.split("/").map(encodeURIComponent).join("/")}`, d.branch) : "—"}</dd>
      </div>
      <div>
        <dt>Commit</dt>
        <dd className="mono">{d.commitSha ? link(`commit/${d.commitSha}`, shortSha(d.commitSha) ?? "") : <span className="muted">Latest on the branch</span>}</dd>
      </div>
      {d.status === "ready" && (
        <div>
          <dt>URL</dt>
          <dd>
            {d.url ? (
              <>
                <a className="link" href={d.url} target="_blank" rel="noreferrer">{d.url}</a> <CopyButton value={d.url} label="Copy URL" />
              </>
            ) : (
              <span className="muted">The files are published, but the public URL is not configured on the Shipyard server.</span>
            )}
          </dd>
        </div>
      )}
    </dl>
  );
}

/** Queues a new manual deployment of the same branch and commit. */
function DeployAgain({ deployment: d, project }: { deployment: Deployment; project: Project | undefined }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useLayoutEffect(() => () => setError(null), []);

  async function deploy() {
    setPending(true);
    setError(null);
    try {
      const { data, error } = await api.POST("/projects/{projectId}/deployments", {
        params: { path: { projectId: d.projectId } },
        body: { ...(d.branch && { branch: d.branch }), ...(d.commitSha && { commitSha: d.commitSha }) },
      });
      if (error) setError(errorMessage(error));
      else router.push(`/deployments/${data.id}`);
    } catch (e) {
      setError(errorMessage(e));
    }
    setPending(false);
  }

  const noRepo = project?.repoUrl === null;
  const what = d.commitSha ? "Builds the same commit again." : "Builds the latest commit of the branch.";
  const production = project && d.branch === project.defaultBranch ? " Production moves to it when it is ready." : "";
  return (
    <>
      {error && <span className="field-error" role="alert">{error}</span>}
      <button type="button" className="btn" onClick={() => void deploy()} disabled={pending || noRepo} title={noRepo ? "Connect a repository first" : what + production}>
        {pending ? "Queuing…" : "Deploy again"}
      </button>
    </>
  );
}
