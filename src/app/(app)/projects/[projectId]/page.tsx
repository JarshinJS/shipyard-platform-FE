"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DeploymentRow } from "@/components/deployment-row";
import { StatusBadge } from "@/components/status";
import { EmptyState, ErrorBanner, Modal, Skeleton } from "@/components/ui";
import { api, errorMessage, isTerminal, type Project } from "@/lib/api/client";
import { repoLabel, timeAgo } from "@/lib/format";
import { usePoll } from "@/lib/use-poll";

export default function ProjectPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const params = { params: { path: { projectId } } };

  const project = usePoll(async () => {
    const { data, error } = await api.GET("/projects/{projectId}", params);
    if (error) throw error;
    return data;
  });
  const deployments = usePoll(
    async () => {
      const { data, error } = await api.GET("/projects/{projectId}/deployments", params);
      if (error) throw error;
      return [...data.items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    { intervalMs: 3000, shouldPoll: (items) => items.some((d) => !isTerminal(d.status)) },
  );

  if (project.error) {
    return (
      <>
        <Breadcrumb />
        <ErrorBanner message={errorMessage(project.error, "Could not load this project.")} onRetry={() => void project.reload()} />
      </>
    );
  }
  if (!project.data) return <><Breadcrumb /><Skeleton rows={4} /></>;

  const p = project.data;
  const items = deployments.data ?? [];
  const latest = items[0];
  const lastReady = items.find((d) => d.status === "ready");

  return (
    <>
      <Breadcrumb name={p.name} />
      <div className="page-head">
        <div>
          <h1>{p.name}</h1>
          {p.repoUrl ? (
            <a className="muted mono small link" href={p.repoUrl} target="_blank" rel="noreferrer">
              {repoLabel(p.repoUrl)} ↗
            </a>
          ) : (
            <span className="muted small">No repository connected</span>
          )}
        </div>
        <DeployButton project={p} onDeployed={() => void deployments.reload()} />
      </div>

      <section className="summary">
        <div className="summary-item">
          <span className="label">Latest deployment</span>
          {latest ? (
            <Link href={`/deployments/${latest.id}`} className="summary-value">
              <StatusBadge status={latest.status} /> <span className="muted small">{timeAgo(latest.createdAt)}</span>
            </Link>
          ) : (
            <span className="summary-value muted">None yet</span>
          )}
        </div>
        <div className="summary-item">
          <span className="label">Last ready</span>
          <span className="summary-value">
            {lastReady ? <Link className="link" href={`/deployments/${lastReady.id}`}>{timeAgo(lastReady.finishedAt ?? lastReady.createdAt)}</Link> : <span className="muted">—</span>}
          </span>
        </div>
        <div className="summary-item">
          <span className="label">Branch</span>
          <span className="summary-value mono">⎇ {p.defaultBranch}</span>
        </div>
      </section>

      <section className="section">
        <h2>Deployments</h2>
        {deployments.error ? (
          <ErrorBanner message={errorMessage(deployments.error, "Could not load deployments.")} onRetry={() => void deployments.reload()} />
        ) : deployments.loading ? (
          <Skeleton rows={3} />
        ) : items.length === 0 ? (
          <EmptyState title="No deployments yet" action={<DeployButton project={p} onDeployed={() => void deployments.reload()} />}>
            Queue your first build. A connected worker picks it up within seconds.
          </EmptyState>
        ) : (
          <ul className="rows">{items.map((d) => <DeploymentRow key={d.id} d={d} />)}</ul>
        )}
      </section>

      <section className="section">
        <h2>Build settings</h2>
        <dl className="settings">
          <div><dt>Install command</dt><dd className="mono">{p.installCommand ?? <span className="muted">Auto-detected</span>}</dd></div>
          <div><dt>Build command</dt><dd className="mono">{p.buildCommand ?? <span className="muted">Auto-detected</span>}</dd></div>
          <div><dt>Output directory</dt><dd className="mono">{p.outputDir}</dd></div>
          <div><dt>Created</dt><dd>{timeAgo(p.createdAt)}</dd></div>
        </dl>
      </section>
    </>
  );
}

function Breadcrumb({ name }: { name?: string }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <Link href="/">Projects</Link>
      {name && <><span aria-hidden>/</span><span>{name}</span></>}
    </nav>
  );
}

function DeployButton({ project, onDeployed }: { project: Project; onDeployed: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [branch, setBranch] = useState(project.defaultBranch);
  const [commitSha, setSha] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shaError = commitSha && !/^[0-9a-f]{40}$/.test(commitSha) ? "Full 40-character lowercase SHA" : null;

  async function deploy(e?: FormEvent) {
    e?.preventDefault();
    if (shaError) return;
    setPending(true);
    setError(null);
    const { data, error } = await api.POST("/projects/{projectId}/deployments", {
      params: { path: { projectId: project.id } },
      body: { ...(branch.trim() && { branch: branch.trim() }), ...(commitSha && { commitSha }) },
    });
    setPending(false);
    if (error || !data) return setError(errorMessage(error));
    setOpen(false);
    onDeployed();
    router.push(`/deployments/${data.id}`);
  }

  return (
    <div className="split">
      <button className="btn btn-primary split-main" onClick={() => void deploy()} disabled={pending || !project.repoUrl} title={project.repoUrl ? `Deploy ${project.defaultBranch}` : "Connect a repository first"}>
        {pending && !open ? "Queuing…" : `Deploy ${project.defaultBranch}`}
      </button>
      <button className="btn btn-primary split-more" onClick={() => setOpen(true)} disabled={!project.repoUrl} aria-label="Deploy options">▾</button>
      {error && !open && <p className="field-error split-error" role="alert">{error}</p>}
      <Modal open={open} onClose={() => setOpen(false)} title="Deploy" description="Build a specific branch or commit.">
        <form className="form" onSubmit={(e) => void deploy(e)}>
          <label className="field">
            <span>Branch</span>
            <input value={branch} onChange={(e) => setBranch(e.target.value)} />
          </label>
          <label className="field">
            <span>Commit SHA <span className="muted">(optional)</span></span>
            <input className="mono" placeholder="Latest commit on the branch" value={commitSha} onChange={(e) => setSha(e.target.value.trim())} aria-invalid={!!shaError} />
            {shaError && <small className="field-error">{shaError}</small>}
          </label>
          {error && <p className="field-error" role="alert">{error}</p>}
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={pending || !!shaError}>{pending ? "Queuing…" : "Deploy"}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
