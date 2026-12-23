"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { Deployment } from "@/lib/api/client";
import { duration, shortSha, timeAgo } from "@/lib/format";
import { useNow } from "@/lib/use-poll";
import { StatusBadge, failureLabel } from "./status";

export const triggerLabel: Record<Deployment["trigger"], string> = {
  manual: "Manual",
  push: "Push",
  pull_request: "Pull request",
};

export function DeploymentRow({ d, isProduction = false, action }: { d: Deployment; isProduction?: boolean; action?: ReactNode }) {
  const now = useNow(1000);
  const took = duration(d.startedAt ?? d.queuedAt, d.finishedAt, now);
  return (
    <li className="project-row">
      <Link href={`/deployments/${d.id}`} className="row">
        <span className="row-status"><StatusBadge status={d.status} /></span>
        <span className="row-main">
          <span>
            <span className="mono">{d.id.slice(0, 8)}</span>
            {isProduction && <span className="badge project-prod-badge">Production</span>}
          </span>
          <span className="muted small">
            {triggerLabel[d.trigger]}
            {d.prNumber !== null && <> #{d.prNumber}</>}
            {d.branch && <> · ⎇ {d.branch}</>}
            {d.commitSha && <> · <span className="mono">{shortSha(d.commitSha)}</span></>}
            {d.failureKind && <> · <span className="text-failed">{failureLabel(d.failureKind)}</span></>}
          </span>
        </span>
        <span className="row-meta muted small">
          {took && <span title="Duration">⏱ {took}</span>}
          <span>{timeAgo(d.createdAt, now)}</span>
        </span>
        <span className="row-chevron" aria-hidden>›</span>
      </Link>
      <div className="project-row-action">{action}</div>
    </li>
  );
}
