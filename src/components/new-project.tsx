"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, errorMessage, type CreateProjectBody } from "@/lib/api/client";
import { Modal } from "./ui";

const NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const REPO_RE = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+?(\.git)?\/?$/;

/** "https://github.com/me/My_Site.git" → "my-site" */
function nameFromRepo(url: string): string {
  const m = url.match(/github\.com\/[^/]+\/([^/]+?)(\.git)?\/?$/);
  if (!m?.[1]) return "";
  return m[1].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

export function NewProjectButton({ className = "btn btn-primary" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={className} onClick={() => setOpen(true)}>
        <span aria-hidden>+</span> New project
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="New project" description="Point Shipyard at a GitHub repository. You can deploy right after.">
        {open && <NewProjectForm onCancel={() => setOpen(false)} />}
      </Modal>
    </>
  );
}

function NewProjectForm({ onCancel }: { onCancel: () => void }) {
  const router = useRouter();
  const [repoUrl, setRepoUrl] = useState("");
  const [name, setName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [branch, setBranch] = useState("");
  const [installCommand, setInstall] = useState("");
  const [buildCommand, setBuild] = useState("");
  const [outputDir, setOutput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const repoError = repoUrl && !REPO_RE.test(repoUrl.trim()) ? "Use a URL like https://github.com/owner/repo" : null;
  const nameError = name && !NAME_RE.test(name) ? "Lowercase letters, digits and single hyphens" : null;
  const canSubmit = !!name && !nameError && !repoError && !pending;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setPending(true);
    setError(null);
    const body: CreateProjectBody = {
      name,
      repoUrl: repoUrl.trim() ? repoUrl.trim().replace(/\/$/, "") : null,
      ...(branch.trim() && { defaultBranch: branch.trim() }),
      ...(installCommand.trim() && { installCommand: installCommand.trim() }),
      ...(buildCommand.trim() && { buildCommand: buildCommand.trim() }),
      ...(outputDir.trim() && { outputDir: outputDir.trim() }),
    };
    const { data, error } = await api.POST("/projects", { body });
    if (error || !data) {
      setError(errorMessage(error));
      setPending(false);
      return;
    }
    router.push(`/projects/${data.id}`);
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="form">
      <label className="field">
        <span>GitHub repository</span>
        <input
          autoFocus
          placeholder="https://github.com/owner/repo"
          value={repoUrl}
          onChange={(e) => {
            setRepoUrl(e.target.value);
            if (!nameTouched) setName(nameFromRepo(e.target.value.trim()));
          }}
          aria-invalid={!!repoError}
        />
        {repoError ? <small className="field-error">{repoError}</small> : <small className="muted">Public repositories for now.</small>}
      </label>

      <label className="field">
        <span>Project name</span>
        <input
          placeholder="my-site"
          value={name}
          maxLength={40}
          onChange={(e) => {
            setNameTouched(true);
            setName(e.target.value.toLowerCase());
          }}
          aria-invalid={!!nameError}
          required
        />
        {nameError ? <small className="field-error">{nameError}</small> : <small className="muted">Used in your deployment URLs.</small>}
      </label>

      <details className="advanced">
        <summary>Build settings</summary>
        <p className="muted small">Leave blank to use the defaults.</p>
        <div className="grid-2">
          <label className="field">
            <span>Branch</span>
            <input placeholder="main" value={branch} onChange={(e) => setBranch(e.target.value)} />
          </label>
          <label className="field">
            <span>Output directory</span>
            <input placeholder="dist" value={outputDir} onChange={(e) => setOutput(e.target.value)} />
          </label>
          <label className="field">
            <span>Install command</span>
            <input className="mono" placeholder="pnpm install" value={installCommand} onChange={(e) => setInstall(e.target.value)} />
          </label>
          <label className="field">
            <span>Build command</span>
            <input className="mono" placeholder="pnpm build" value={buildCommand} onChange={(e) => setBuild(e.target.value)} />
          </label>
        </div>
      </details>

      {error && <p className="field-error" role="alert">{error}</p>}

      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
          {pending ? "Creating…" : "Create project"}
        </button>
      </div>
    </form>
  );
}
