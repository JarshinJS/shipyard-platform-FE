"use client";

import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { api, errorMessage, type Project } from "@/lib/api/client";
import { shortSha, timeAgo } from "@/lib/format";
import { useNow } from "@/lib/use-poll";
import { DEPLOYMENT_LIMIT, type ProjectDeployments } from "./production-data";
import { ConfirmDialog, CopyButton } from "./ui";

export function ProductionCard({
  project,
  data,
  onChanged,
}: {
  project: Project;
  data: ProjectDeployments;
  onChanged: () => void;
}) {
  const now = useNow(30_000);
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  useLayoutEffect(
    () => () => {
      setConfirming(false);
      setDone(null);
    },
    [],
  );

  const alias = data.aliases.find((a) => a.kind === "production");
  const current = data.production;
  // Mirrors rollbackProduction in the API: newest ready push or manual build of the default branch before the current one.
  const previous =
    current &&
    data.deployments.find(
      (d) =>
        d.status === "ready" &&
        d.trigger !== "pull_request" &&
        d.branch === project.defaultBranch &&
        d.createdAt < current.createdAt,
    );
  const nothingEarlier = !previous && data.deployments.length < DEPLOYMENT_LIMIT;

  async function rollback() {
    setDone(null);
    const { data: moved, error } = await api.POST("/projects/{projectId}/rollback", {
      params: { path: { projectId: project.id } },
      body: {},
    });
    if (error) return errorMessage(error);
    setDone(`Production now serves deployment ${moved.deploymentId.slice(0, 8)}.`);
    onChanged();
    return null;
  }

  return (
    <section className="panel project-production">
      <h2>Production</h2>
      {!alias ? (
        <p className="muted">
          Nothing is in production yet. It is set when a push or manual deployment of{" "}
          <span className="mono">{project.defaultBranch}</span> becomes ready. You can also promote any ready deployment.
        </p>
      ) : (
        <>
          {alias.url ? (
            <div className="project-url-line">
              <a className="project-url mono link" href={alias.url} target="_blank" rel="noreferrer">{alias.url}</a>
              <a className="btn btn-primary btn-sm" href={alias.url} target="_blank" rel="noreferrer">Visit</a>
              <CopyButton value={alias.url} />
            </div>
          ) : (
            <p className="muted">
              <span className="mono">{alias.name}</span>: the public URL is not configured yet (the API needs EDGE_PUBLIC_URL).
            </p>
          )}
          <dl className="project-facts">
            <div>
              <dt className="label">Deployment</dt>
              <dd><Link className="mono link" href={`/deployments/${alias.deploymentId}`}>{alias.deploymentId.slice(0, 8)}</Link></dd>
            </div>
            <div>
              <dt className="label">Branch</dt>
              <dd className="mono">{current?.branch ?? "—"}</dd>
            </div>
            <div>
              <dt className="label">Commit</dt>
              <dd className="mono">{shortSha(current?.commitSha ?? null) ?? "—"}</dd>
            </div>
            <div>
              <dt className="label">Created</dt>
              <dd>{current ? timeAgo(current.createdAt, now) : "—"}</dd>
            </div>
          </dl>
          <div className="project-production-actions">
            <button type="button" className="btn btn-sm" onClick={() => setConfirming(true)} disabled={nothingEarlier}>
              Roll back
            </button>
            {nothingEarlier && <span className="muted small">There is no earlier deployment to roll back to.</span>}
          </div>
        </>
      )}
      <p className="small project-done" aria-live="polite">{done}</p>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Roll back production?"
        description={`Production moves to ${previous ? `deployment ${previous.id.slice(0, 8)}` : "the previous production deployment"} without rebuilding. The next new deployment of ${project.defaultBranch} that becomes ready takes production again.`}
        confirmLabel="Roll back"
        onConfirm={rollback}
      />
    </section>
  );
}
