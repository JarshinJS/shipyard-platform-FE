"use client";

import { useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { api, errorMessage, type Project, type UpdateProjectBody } from "@/lib/api/client";

type TextKey = "defaultBranch" | "installCommand" | "buildCommand" | "outputDir";
type Edits = Partial<Record<TextKey, string>> & { spa?: boolean };

const fields: { key: TextKey; label: string; max: number; placeholder?: string; help: string }[] = [
  { key: "defaultBranch", label: "Default branch", max: 255, help: "Used when you deploy without choosing a branch." },
  { key: "outputDir", label: "Output directory", max: 255, help: "Folder the build writes the site to, inside the repository." },
  { key: "installCommand", label: "Install command", max: 500, placeholder: "Auto-detected", help: "Empty: chosen from your lockfile." },
  { key: "buildCommand", label: "Build command", max: 500, placeholder: "npm run build", help: "Empty: npm run build." },
];

const isCommand = (key: TextKey) => key === "installCommand" || key === "buildCommand";

function fieldError(key: TextKey, value: string, max: number): string | null {
  if (value.includes("\0")) return "Cannot contain a NUL character";
  if (value.length > max) return `Must be ${max} characters or fewer`;
  if (!isCommand(key) && !value) return "Cannot be empty";
  // The worker fails a build whose output directory is the repository itself or outside it.
  if (key === "outputDir") {
    const parts: string[] = [];
    for (const part of value.split("/")) {
      if (part === "..") {
        if (parts.pop() === undefined) return "Must stay inside the repository";
      } else if (part && part !== ".") parts.push(part);
    }
    if (value.startsWith("/") || value.includes("\\") || parts.length === 0) return "Use a folder inside the repository, such as dist";
  }
  return null;
}

export function BuildSettingsForm({ project, reload }: { project: Project; reload: () => Promise<unknown> }) {
  const id = useId();
  // Only changed fields are held, so a background reload updates the others and never overwrites an edit.
  const [edits, setEdits] = useState<Edits>({});
  const [saved, setSaved] = useState<Project | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const visit = useRef(0);
  useLayoutEffect(() => () => {
    visit.current++;
    setDone(false);
    setError(null);
  }, []);

  // The save response stands in until a reload catches up.
  const base = saved && saved.updatedAt > project.updatedAt ? saved : project;
  const current = (key: TextKey) => edits[key] ?? base[key] ?? "";
  const spa = edits.spa ?? base.spa;

  const changed = fields.filter((f) => edits[f.key] !== undefined && edits[f.key]?.trim() !== (base[f.key] ?? ""));
  const spaChanged = spa !== base.spa;
  const invalid = changed.some((f) => fieldError(f.key, current(f.key).trim(), f.max));
  const dirty = changed.length > 0 || spaChanged;

  function edit(next: Edits) {
    setDone(false);
    setError(null);
    setEdits((e) => ({ ...e, ...next }));
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!dirty || invalid || pending) return;
    const body: UpdateProjectBody = {};
    for (const { key } of changed) {
      const value = current(key).trim();
      if (key === "installCommand" || key === "buildCommand") body[key] = value || null;
      else body[key] = value;
    }
    if (spaChanged) body.spa = spa;

    const started = visit.current;
    setPending(true);
    setError(null);
    setDone(false);
    try {
      const { data, error } = await api.PATCH("/projects/{projectId}", { params: { path: { projectId: project.id } }, body });
      if (error || !data) {
        setError(errorMessage(error, "Could not save."));
        return;
      }
      setSaved(data);
      setEdits({});
      if (visit.current === started) setDone(true);
      await reload();
    } catch (err) {
      setError(errorMessage(err, "Could not save."));
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="panel st-form" onSubmit={(e) => void save(e)} noValidate>
      <fieldset disabled={pending}>
        <div className="grid-2">
          {fields.map((f) => {
            const value = current(f.key);
            const problem = edits[f.key] === undefined ? null : fieldError(f.key, value.trim(), f.max);
            const inputId = `${id}-${f.key}`;
            return (
              <div key={f.key} className="field st-field">
                <label htmlFor={inputId}>{f.label}</label>
                <input
                  id={inputId}
                  className="mono"
                  value={value}
                  placeholder={f.placeholder}
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                  aria-invalid={!!problem}
                  aria-describedby={`${inputId}-help`}
                  onChange={(e) => {
                    const next = e.target.value;
                    edit({ [f.key]: next === (base[f.key] ?? "") ? undefined : next });
                  }}
                />
                <small id={`${inputId}-help`} className={problem ? "field-error" : "muted"}>{problem ?? f.help}</small>
              </div>
            );
          })}
        </div>
        <label className="st-check">
          <input type="checkbox" checked={spa} onChange={(e) => edit({ spa: e.target.checked === base.spa ? undefined : e.target.checked })} />
          <span>
            Single-page app
            <small className="muted">Serve /index.html for unknown paths without a file extension.</small>
          </span>
        </label>
      </fieldset>

      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="st-actions">
        <p className="st-status small" aria-live="polite">{done ? "Saved. Deploy again to apply." : ""}</p>
        <button type="button" className="btn btn-ghost" disabled={pending || Object.values(edits).every((v) => v === undefined)} onClick={() => { setEdits({}); setError(null); }}>
          Reset
        </button>
        <button type="submit" className="btn btn-primary" disabled={pending || !dirty || invalid}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
