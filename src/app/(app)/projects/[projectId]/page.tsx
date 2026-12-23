"use client";

import { useId, useLayoutEffect, useState } from "react";
import { DeployButton } from "@/components/deploy-button";
import { DeploymentRow, triggerLabel } from "@/components/deployment-row";
import { ProductionCard } from "@/components/production-card";
import { DEPLOYMENT_LIMIT, useProjectDeployments } from "@/components/production-data";
import { useProject } from "@/components/project-context";
import { PromoteButton } from "@/components/promote-button";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui";
import { WorkerOfflineNotice } from "@/components/worker-status";
import { errorMessage, isTerminal, type DeploymentStatus } from "@/lib/api/client";

const groups: { key: string; label: string; match: (s: DeploymentStatus) => boolean }[] = [
  { key: "all", label: "All", match: () => true },
  { key: "ready", label: "Ready", match: (s) => s === "ready" },
  { key: "progress", label: "In progress", match: (s) => !isTerminal(s) },
  { key: "failed", label: "Failed / canceled", match: (s) => s === "failed" || s === "canceled" },
];

export default function ProjectPage() {
  const { project: p } = useProject();
  const { data, error, reload } = useProjectDeployments(p.id);
  const [group, setGroup] = useState("all");
  const [trigger, setTrigger] = useState("");
  const [branch, setBranch] = useState("");
  const [promoted, setPromoted] = useState<string | null>(null);
  useLayoutEffect(() => () => setPromoted(null), []);
  const triggerId = useId();
  const branchId = useId();

  if (!data)
    return error ? (
      <ErrorBanner message={errorMessage(error, "Could not load deployments.")} onRetry={() => void reload()} />
    ) : (
      <Skeleton rows={4} />
    );

  const items = data.deployments;
  const productionId = data.aliases.find((a) => a.kind === "production")?.deploymentId;
  const branches = [...new Set(items.flatMap((d) => (d.branch ? [d.branch] : [])))].sort();
  const match = groups.find((g) => g.key === group)?.match ?? (() => true);
  const shown = items.filter((d) => match(d.status) && (!trigger || d.trigger === trigger) && (!branch || d.branch === branch));

  return (
    <>
      {error ? <ErrorBanner message={errorMessage(error, "Could not refresh deployments.")} onRetry={() => void reload()} /> : null}
      {items.some((d) => d.status === "queued") && <WorkerOfflineNotice />}
      <ProductionCard project={p} data={data} onChanged={() => void reload()} />

      <section className="section">
        <h2>Deployments</h2>
        <p className="small project-done" aria-live="polite">{promoted}</p>
        {items.length === 0 ? (
          <EmptyState title="No deployments yet" action={<DeployButton project={p} onDeployed={() => void reload()} />}>
            Queue your first build. A connected worker picks it up within seconds.
          </EmptyState>
        ) : (
          <>
            <div className="project-filters">
              <div className="project-segments" role="group" aria-label="Status">
                {groups.map((g) => (
                  <button key={g.key} type="button" className={`btn btn-sm ${group === g.key ? "project-segment-on" : "btn-ghost"}`} aria-pressed={group === g.key} onClick={() => setGroup(g.key)}>
                    {g.label}
                  </button>
                ))}
              </div>
              <label className="project-filter" htmlFor={triggerId}>
                <span className="label">Trigger</span>
                <select id={triggerId} value={trigger} onChange={(e) => setTrigger(e.target.value)}>
                  <option value="">Any</option>
                  {Object.entries(triggerLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="project-filter" htmlFor={branchId}>
                <span className="label">Branch</span>
                <select id={branchId} value={branch} onChange={(e) => setBranch(e.target.value)}>
                  <option value="">Any</option>
                  {branch && !branches.includes(branch) && <option value={branch}>{branch}</option>}
                  {branches.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </label>
            </div>
            {shown.length === 0 ? (
              <EmptyState
                title="No matching deployments"
                action={<button type="button" className="btn" onClick={() => { setGroup("all"); setTrigger(""); setBranch(""); }}>Clear filters</button>}
              />
            ) : (
              <ul className="rows">
                {shown.map((d) => (
                  <DeploymentRow
                    key={d.id}
                    d={d}
                    isProduction={d.id === productionId}
                    action={<PromoteButton deployment={d} isProduction={d.id === productionId} onDone={() => {
                      setPromoted(`Production now serves deployment ${d.id.slice(0, 8)}.`);
                      void reload();
                    }} className="btn btn-sm" />}
                  />
                ))}
              </ul>
            )}
            {items.length >= DEPLOYMENT_LIMIT && (
              <p className="muted small project-limit">Showing the {DEPLOYMENT_LIMIT} most recent deployments. Older ones are not listed, and filters only search these.</p>
            )}
          </>
        )}
      </section>
    </>
  );
}
