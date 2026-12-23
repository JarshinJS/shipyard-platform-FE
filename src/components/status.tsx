import type { Deployment, DeploymentStatus } from "@/lib/api/client";

const labels: Record<DeploymentStatus, string> = {
  queued: "Queued",
  building: "Building",
  uploading: "Uploading",
  ready: "Ready",
  failed: "Failed",
  canceled: "Canceled",
};

const failureLabels: Record<NonNullable<Deployment["failureKind"]>, string> = {
  build: "Build error",
  infra: "Infrastructure error",
  timeout: "Timed out",
  canceled_by_system: "Canceled by system",
};

export const failureLabel = (k: Deployment["failureKind"]) => (k ? failureLabels[k] : null);

export function StatusDot({ status }: { status: DeploymentStatus }) {
  return <span className={`dot dot-${status}`} aria-hidden />;
}

export function StatusBadge({ status }: { status: DeploymentStatus }) {
  return (
    <span className={`badge badge-${status}`}>
      <StatusDot status={status} />
      {labels[status]}
    </span>
  );
}

const steps = ["queued", "building", "uploading", "ready"] as const;

/** Horizontal progress through queued → building → uploading → ready. */
export function StatusPipeline({ deployment }: { deployment: Deployment }) {
  const { status } = deployment;
  const reached: Record<(typeof steps)[number], string | null> = {
    queued: deployment.queuedAt,
    building: deployment.startedAt,
    uploading: deployment.uploadedAt,
    ready: status === "ready" ? deployment.finishedAt : null,
  };
  const currentIndex = steps.indexOf(status as (typeof steps)[number]);
  // For failed/canceled: the step that was running when it stopped.
  const stoppedAt = currentIndex === -1 ? [...steps].reverse().find((s) => reached[s]) : undefined;

  return (
    <ol className="pipeline" aria-label="Deployment progress">
      {steps.map((step, i) => {
        let state: "done" | "active" | "stopped" | "todo" = "todo";
        if (currentIndex >= 0) {
          if (i < currentIndex || status === "ready") state = "done";
          else if (i === currentIndex) state = "active";
        } else if (reached[step]) {
          state = step === stoppedAt ? "stopped" : "done";
        }
        return (
          <li key={step} className={`step step-${state} ${state === "stopped" && status === "canceled" ? "dep-step-canceled" : ""}`} aria-current={state === "active" ? "step" : undefined}>
            <span className="step-marker" aria-hidden>{state === "done" ? "✓" : state === "stopped" ? "✕" : i + 1}</span>
            <span className="step-label">
              {labels[step]}
              {state === "stopped" && <span className="dep-sr">, {status === "canceled" ? "canceled here" : "failed here"}</span>}
              {state === "done" && <span className="dep-sr">, done</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
