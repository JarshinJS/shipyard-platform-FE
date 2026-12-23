"use client";

import { useLayoutEffect, useState } from "react";
import { api, errorCode, errorMessage, isTerminal, type Deployment } from "@/lib/api/client";
import { ConfirmDialog } from "./ui";

/** Stops an unfinished deployment. Once it is finished, only shows a note if the cancel came too late. */
export function CancelButton({
  deployment,
  onDone,
  className = "btn",
}: {
  deployment: Deployment;
  onDone?: () => Promise<unknown> | void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [tooLate, setTooLate] = useState(false);
  useLayoutEffect(
    () => () => {
      setOpen(false);
      setTooLate(false);
    },
    [],
  );

  async function cancel() {
    const { error } = await api.POST("/deployments/{deploymentId}/cancel", {
      params: { path: { deploymentId: deployment.id } },
    });
    if (error && errorCode(error) !== "conflict") return errorMessage(error);
    setTooLate(!!error);
    await onDone?.();
    return null;
  }

  const active = !isTerminal(deployment.status);
  return (
    <>
      <span className="muted small" role="status">{tooLate && "This deployment had already finished."}</span>
      {active && (
        <button type="button" className={className} onClick={() => setOpen(true)}>
          Cancel deployment
        </button>
      )}
      {active && open && (
        <ConfirmDialog
          open
          onClose={() => setOpen(false)}
          title="Cancel this deployment?"
          description={
            deployment.status === "queued"
              ? "It will not be built. Your live URLs do not change."
              : "The build stops and nothing is published. Your live URLs do not change."
          }
          confirmLabel="Cancel deployment"
          cancelLabel="Keep running"
          danger
          onConfirm={cancel}
        />
      )}
    </>
  );
}
