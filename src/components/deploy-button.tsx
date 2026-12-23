"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, errorMessage, type Project } from "@/lib/api/client";
import { Modal } from "./ui";

export function DeployButton({ project, onDeployed }: { project: Project; onDeployed?: () => void }) {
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
    onDeployed?.();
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
