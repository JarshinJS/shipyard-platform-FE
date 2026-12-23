"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useState, type FormEvent } from "react";
import { api, errorMessage, type Project } from "@/lib/api/client";
import { Modal } from "./ui";

export function DeployButton({ project, onDeployed }: { project: Project; onDeployed?: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [branch, setBranch] = useState(project.defaultBranch);
  const [commitSha, setSha] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [defaultBranch, setDefaultBranch] = useState(project.defaultBranch);
  if (defaultBranch !== project.defaultBranch) {
    setDefaultBranch(project.defaultBranch);
    setBranch(project.defaultBranch);
  }
  useLayoutEffect(
    () => () => {
      setOpen(false);
      setError(null);
    },
    [],
  );
  const shaError = commitSha && !/^[0-9a-f]{40}$/.test(commitSha) ? "Full 40-character lowercase SHA" : null;

  async function deploy(body: { branch?: string; commitSha?: string }) {
    setPending(true);
    setError(null);
    try {
      const { data, error } = await api.POST("/projects/{projectId}/deployments", {
        params: { path: { projectId: project.id } },
        body,
      });
      if (error || !data) return setError(errorMessage(error));
      setOpen(false);
      onDeployed?.();
      router.push(`/deployments/${data.id}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (shaError) return;
    void deploy({ ...(branch.trim() && { branch: branch.trim() }), ...(commitSha && { commitSha }) });
  }

  function show(next: boolean) {
    setOpen(next);
    setError(null);
  }

  return (
    <div className="split">
      <button className="btn btn-primary split-main" onClick={() => void deploy({ branch: project.defaultBranch })} disabled={pending || !project.repoUrl} title={project.repoUrl ? `Deploy ${project.defaultBranch}` : "Connect a repository first"}>
        {pending && !open ? "Queuing…" : `Deploy ${project.defaultBranch}`}
      </button>
      <button className="btn btn-primary split-more" onClick={() => show(true)} disabled={!project.repoUrl} aria-label="Deploy options">▾</button>
      {error && !open && <p className="field-error split-error project-deploy-error" role="alert">{error}</p>}
      <Modal open={open} onClose={() => show(false)} title="Deploy" description="Build a specific branch or commit.">
        <form className="form" onSubmit={submit}>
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
            <button type="button" className="btn btn-ghost" onClick={() => show(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={pending || !!shaError}>{pending ? "Queuing…" : "Deploy"}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
