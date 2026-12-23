"use client";

import Link from "next/link";
import { DeployButton } from "@/components/deploy-button";
import { DeploymentRow } from "@/components/deployment-row";
import { StatusBadge } from "@/components/status";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui";
import { api, errorMessage, isTerminal } from "@/lib/api/client";
import { useProject } from "@/components/project-context";
import { timeAgo } from "@/lib/format";
import { usePoll } from "@/lib/use-poll";

export default function ProjectPage() {
  const { project: p } = useProject();
  const params = { params: { path: { projectId: p.id } } };
  const deployments = usePoll(
    async () => {
      const { data, error } = await api.GET("/projects/{projectId}/deployments", params);
      if (error) throw error;
      return [...data.items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    { intervalMs: 3000, shouldPoll: (items) => items.some((d) => !isTerminal(d.status)) },
  );

  const items = deployments.data ?? [];
  const latest = items[0];
  const lastReady = items.find((d) => d.status === "ready");

  return (
    <>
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
