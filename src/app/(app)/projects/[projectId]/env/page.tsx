"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { AddEnvVarForm } from "@/components/env-add-form";
import { BulkEnvImport } from "@/components/env-bulk";
import { ReplaceEnvVarForm } from "@/components/env-replace-form";
import { BUILD_OVERRIDES, MAX_ENV_VARS } from "@/components/env-save";
import { useProject } from "@/components/project-context";
import { ConfirmDialog, EmptyState, ErrorBanner, Modal, Skeleton } from "@/components/ui";
import { api, errorCode, errorMessage } from "@/lib/api/client";
import { absoluteTime, timeAgo } from "@/lib/format";
import { useNow, usePoll } from "@/lib/use-poll";

export default function EnvPage() {
  const { project } = useProject();
  return <EnvVars key={project.id} projectId={project.id} />;
}

function EnvVars({ projectId }: { projectId: string }) {
  const list = usePoll(async () => {
    const { data, error } = await api.GET("/projects/{projectId}/env", { params: { path: { projectId } } });
    if (error) throw error;
    return data.items;
  });
  const now = useNow(30_000);
  const [replacing, setReplacing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const visit = useRef(0);

  useLayoutEffect(() => () => {
    visit.current++;
    setReplacing(null);
    setDeleting(null);
    setNote("");
  }, []);

  const items = list.data;
  const names = items && new Set(items.map((v) => v.name));

  async function remove(name: string): Promise<string | null> {
    const started = visit.current;
    const { error } = await api.DELETE("/projects/{projectId}/env/{name}", { params: { path: { projectId, name } } });
    // Already gone counts as deleted.
    if (error && errorCode(error) !== "not_found") return errorMessage(error, "Could not delete.");
    await list.reload();
    if (visit.current === started) setNote(`Deleted ${name}. Deploy again to apply.`);
    return null;
  }

  return (
    <>
      <section>
        <h2>Environment variables{items ? <span className="muted small"> {items.length} of {MAX_ENV_VARS}</span> : null}</h2>
        <p className="muted env-intro">
          Available to your builds. Values are write-only: after saving they cannot be shown again, only replaced or deleted.
        </p>
        <div className="banner banner-warn">
          <span>
            Anything a build writes into its output is public. Frontend variables such as <span className="mono">VITE_*</span> end up
            visible to visitors. Build logs redact exact matches of values with 4 or more characters.
          </span>
        </div>

        {list.error && items ? (
          <ErrorBanner message={errorMessage(list.error, "Could not refresh the list.")} onRetry={() => void list.reload()} />
        ) : null}
        {!items ? (
          list.error ? (
            <ErrorBanner message={errorMessage(list.error, "Could not load environment variables.")} onRetry={() => void list.reload()} />
          ) : (
            <Skeleton rows={3} />
          )
        ) : items.length === 0 ? (
          <EmptyState title="No environment variables">Add one below, or paste a .env file.</EmptyState>
        ) : (
          <ul className="rows">
            {items.map((v) => (
              <li key={v.name} className="env-row">
                <div className="env-row-main">
                  <span className="mono env-name">{v.name}</span>
                  <span className="muted small" title={absoluteTime(v.updatedAt)}>
                    Updated {timeAgo(v.updatedAt, now)}
                    {BUILD_OVERRIDES.has(v.name) ? " · ignored by builds" : ""}
                  </span>
                </div>
                <div className="env-row-actions">
                  <button type="button" className="btn btn-sm" aria-label={`Replace value of ${v.name}`} onClick={() => { setNote(""); setReplacing(v.name); }}>
                    Replace
                  </button>
                  <button type="button" className="btn btn-sm btn-ghost text-failed" aria-label={`Delete ${v.name}`} onClick={() => { setNote(""); setDeleting(v.name); }}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="env-status small" aria-live="polite">{note}</p>
      </section>

      <section className="section">
        <h2>Add a variable</h2>
        <AddEnvVarForm projectId={projectId} names={names} onSaved={list.reload} />
      </section>

      <section className="section">
        <h2>Paste a .env file</h2>
        <BulkEnvImport projectId={projectId} names={names} onSaved={list.reload} />
      </section>

      <Modal open={replacing !== null} onClose={() => setReplacing(null)} title={`Replace ${replacing ?? ""}`}>
        {replacing !== null && (
          <ReplaceEnvVarForm
            key={replacing}
            projectId={projectId}
            name={replacing}
            onCancel={() => setReplacing(null)}
            onSaved={(stillOpen) => {
              void list.reload();
              if (!stillOpen) return;
              setNote(`Replaced ${replacing}. Deploy again to apply.`);
              setReplacing(null);
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting ?? ""}?`}
        description="Builds started afterwards will not have it. This cannot be undone."
        confirmLabel="Delete"
        danger
        onConfirm={() => (deleting === null ? Promise.resolve(null) : remove(deleting))}
      />
    </>
  );
}
