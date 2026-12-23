"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { errorCode, errorMessage, type CreateProjectBody, type Project } from "@/lib/api/client";
import { MAX_NAME_LENGTH, nameProblem } from "@/lib/project-name";

type Settings = Omit<CreateProjectBody, "repoUrl">;

/** Name and build settings, shared by both ways of adding a repository. */
export function ConfigureForm({
  suggestedName,
  branchPlaceholder,
  ready = true,
  autoFocus = false,
  create,
  onCreated,
  children,
}: {
  suggestedName: string;
  branchPlaceholder: string;
  /** False while the fields in `children` are incomplete. */
  ready?: boolean;
  autoFocus?: boolean;
  create: (settings: Settings) => Promise<{ data?: Project; error?: unknown }>;
  onCreated: () => void;
  children?: ReactNode;
}) {
  const router = useRouter();
  // Null until the user types, so the name keeps following the repository.
  const [typedName, setTypedName] = useState<string | null>(null);
  const [branch, setBranch] = useState("");
  const [outputDir, setOutput] = useState("");
  const [installCommand, setInstall] = useState("");
  const [buildCommand, setBuild] = useState("");
  const [spa, setSpa] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [takenName, setTakenName] = useState<string | null>(null);

  const name = typedName ?? suggestedName;
  const nameError = name && name === takenName ? "That name is already taken" : name ? nameProblem(name) : null;
  const canSubmit = ready && !!name && !nameError && !pending;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setPending(true);
    setError(null);
    try {
      const { data, error } = await create({
        name,
        spa,
        ...(branch.trim() && { defaultBranch: branch.trim() }),
        ...(outputDir.trim() && { outputDir: outputDir.trim() }),
        ...(installCommand.trim() && { installCommand: installCommand.trim() }),
        ...(buildCommand.trim() && { buildCommand: buildCommand.trim() }),
      });
      if (data) {
        onCreated();
        router.push(`/projects/${data.id}`);
        return;
      }
      if (errorCode(error) === "conflict") setTakenName(name);
      else setError(errorMessage(error));
    } catch (e) {
      setError(errorMessage(e));
    }
    setPending(false);
  }

  return (
    <form className="form" onSubmit={(e) => void submit(e)}>
      {children}

      <label className="field">
        <span>Project name</span>
        <input
          autoFocus={autoFocus}
          placeholder="my-site"
          value={name}
          maxLength={MAX_NAME_LENGTH}
          onChange={(e) => setTypedName(e.target.value.toLowerCase())}
          aria-invalid={!!nameError}
          required
        />
        {nameError ? (
          <small className="field-error" role="alert">{nameError}</small>
        ) : (
          <small className="muted">Used in your deployment URLs. It can&apos;t be changed later.</small>
        )}
      </label>

      <details className="advanced">
        <summary>Build settings</summary>
        <p className="muted small">Leave blank to use the defaults.</p>
        <div className="grid-2">
          <label className="field">
            <span>Branch</span>
            <input placeholder={branchPlaceholder} maxLength={255} value={branch} onChange={(e) => setBranch(e.target.value)} />
          </label>
          <label className="field">
            <span>Output directory</span>
            <input placeholder="dist" maxLength={255} value={outputDir} onChange={(e) => setOutput(e.target.value)} />
          </label>
          <label className="field">
            <span>Install command</span>
            <input className="mono" placeholder="Detected from lockfile" maxLength={500} value={installCommand} onChange={(e) => setInstall(e.target.value)} />
          </label>
          <label className="field">
            <span>Build command</span>
            <input className="mono" placeholder="npm run build" maxLength={500} value={buildCommand} onChange={(e) => setBuild(e.target.value)} />
          </label>
        </div>
        <label className="np-check">
          <input type="checkbox" checked={spa} onChange={(e) => setSpa(e.target.checked)} />
          <span>Serve index.html for unknown paths (single-page apps)</span>
        </label>
      </details>

      {error && <p className="field-error" role="alert">{error}</p>}

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
          {pending ? "Creating…" : "Create project"}
        </button>
      </div>
    </form>
  );
}
