"use client";

import { useLayoutEffect, useState } from "react";
import { api, errorMessage, type Deployment } from "@/lib/api/client";
import { ConfirmDialog } from "./ui";

/** Points production at a ready deployment. The API accepts any ready deployment of the project. */
export function PromoteButton({
  deployment,
  isProduction,
  onDone,
  className = "btn",
}: {
  deployment: Deployment;
  isProduction: boolean;
  onDone?: () => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []);

  if (deployment.status !== "ready" || isProduction) return null;
  const shortId = deployment.id.slice(0, 8);

  async function promote() {
    const { error } = await api.POST("/projects/{projectId}/promote", {
      params: { path: { projectId: deployment.projectId } },
      body: { deploymentId: deployment.id },
    });
    if (error) return errorMessage(error);
    onDone?.();
    return null;
  }

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-label={`Promote deployment ${shortId} to production`}>
        Promote
      </button>
      {/* Mounted only while open: lists render one button per deployment. */}
      {open && (
        <ConfirmDialog
          open
          onClose={() => setOpen(false)}
          title="Promote to production?"
          description={`Production will serve deployment ${shortId}${deployment.branch ? ` (branch ${deployment.branch})` : ""}${deployment.trigger === "pull_request" ? ", a pull request build," : ""} without rebuilding. The next new deployment of the default branch that becomes ready takes production again.`}
          confirmLabel="Promote"
          onConfirm={promote}
        />
      )}
    </>
  );
}
