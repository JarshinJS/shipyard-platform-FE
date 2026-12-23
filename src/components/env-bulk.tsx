"use client";

import { useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { BUILD_OVERRIDES, MAX_ENV_VARS, saveEnvVar } from "@/components/env-save";
import { SecretField } from "@/components/env-secret-field";
import { parseDotenv, type DotenvEntry } from "@/lib/dotenv";

type Failed = DotenvEntry & { reason: string };
/** Holds names only, so it can stay on screen after the values are dropped. */
type Report = { saved: string[]; notSaved: { name: string; reason: string }[]; note?: string };

const count = (n: number) => `${n} ${n === 1 ? "variable" : "variables"}`;

export function BulkEnvImport({
  projectId,
  names,
  onSaved,
}: {
  projectId: string;
  names: ReadonlySet<string> | undefined;
  onSaved: () => Promise<unknown>;
}) {
  const [text, setText] = useState("");
  const [failed, setFailed] = useState<Failed[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  // Bumped when the page is left, which ends a running import.
  const visit = useRef(0);

  useLayoutEffect(() => () => {
    visit.current++;
    setText("");
    setFailed([]);
    setReport((r) => (r && r.notSaved.length ? { ...r, note: "Values were cleared when you left. Paste the unsaved ones again." } : null));
  }, []);

  const parsed = useMemo(() => parseDotenv(text), [text]);
  const added = parsed.entries.filter((e) => !names?.has(e.name)).length;
  const overLimit = !!names && names.size + added > MAX_ENV_VARS;

  async function run(entries: DotenvEntry[]) {
    const started = visit.current;
    const left = () => visit.current !== started;
    const saved: string[] = [];
    const errors: Failed[] = [];
    setText("");
    setFailed([]);
    setReport(null);
    for (const [i, entry] of entries.entries()) {
      setProgress({ done: i, total: entries.length });
      const failure = await saveEnvVar(projectId, entry.name, entry.value);
      if (!failure) saved.push(entry.name);
      else errors.push({ ...entry, reason: failure.error });
      const rest = entries.slice(i + 1);
      if (left() || failure?.stop) {
        const reason = left() ? "Not sent: you left the page" : "Not sent: saving stopped";
        errors.push(...rest.map((e) => ({ ...e, reason })));
        break;
      }
    }
    if (saved.length) void onSaved();
    setProgress(null);
    setFailed(left() ? [] : errors);
    // Success notes do not outlive the visit.
    if (left() && !errors.length) return setReport(null);
    setReport({
      saved,
      notSaved: errors.map(({ name, reason }) => ({ name, reason })),
      note: left() && errors.length ? "Values were cleared when you left. Paste the unsaved ones again." : undefined,
    });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (parsed.entries.length && !progress) void run(parsed.entries);
  }

  return (
    <div className="panel env-form">
      {progress ? (
        <p className="hint env-progress" role="status">
          <span className="spinner spinner-sm" aria-hidden /> Saving {progress.done + 1} of {progress.total}…
        </p>
      ) : failed.length ? (
        <div className="env-actions">
          <button type="button" className="btn btn-ghost" onClick={() => { setFailed([]); setReport(null); }}>Discard</button>
          <button type="button" className="btn btn-primary" onClick={() => void run(failed.map(({ name, value }) => ({ name, value })))}>
            Retry {failed.length} unsaved
          </button>
        </div>
      ) : (
        <form className="env-bulk" onSubmit={submit} autoComplete="off">
          <SecretField
            label="Contents of a .env file"
            value={text}
            rows={6}
            placeholder={"API_URL=https://example.com\nAPI_TOKEN=..."}
            onChange={(v) => {
              setText(v);
              setReport(null);
            }}
          />
          {(parsed.entries.length > 0 || parsed.problems.length > 0) && (
            <div className="env-preview" aria-label="Preview">
              {parsed.entries.length > 0 && (
                <ul>
                  {parsed.entries.map((e) => (
                    <li key={e.name}>
                      <span className="mono">{e.name}</span>
                      <span className="muted small">
                        {BUILD_OVERRIDES.has(e.name) ? "ignored by builds" : names ? (names.has(e.name) ? "replaces" : "new") : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {parsed.duplicates.length > 0 && (
                <p className="muted small">Listed more than once, last one wins: <span className="mono">{parsed.duplicates.join(", ")}</span></p>
              )}
              {parsed.problems.length > 0 && (
                <div className="field-error">
                  <p>These lines will be skipped:</p>
                  <ul>
                    {parsed.problems.map((p) => (
                      <li key={p.line}>Line {p.line}{p.name ? ` (${p.name})` : ""}: {p.reason}</li>
                    ))}
                  </ul>
                </div>
              )}
              {overLimit && <p className="field-error">A project can have at most {MAX_ENV_VARS} variables. Some of these will not be saved.</p>}
            </div>
          )}
          <div className="env-actions">
            <button type="button" className="btn btn-ghost" disabled={!text} onClick={() => setText("")}>Clear</button>
            <button type="submit" className="btn btn-primary" disabled={parsed.entries.length === 0}>
              {parsed.entries.length ? `Save ${count(parsed.entries.length)}` : "Save"}
            </button>
          </div>
        </form>
      )}

      <div aria-live="polite">
        {report && report.saved.length > 0 && (
          <p className="env-status small">
            Saved {count(report.saved.length)}: <span className="mono">{report.saved.join(", ")}</span>. Deploy again to apply.
          </p>
        )}
      </div>
      {report && report.notSaved.length > 0 && (
        <div className="banner banner-error env-report" role="alert">
          <div>
            <p>{count(report.notSaved.length)} not saved.</p>
            <ul>
              {report.notSaved.map((f) => (
                <li key={f.name}><span className="mono">{f.name}</span>: {f.reason}</li>
              ))}
            </ul>
            {report.note && <p>{report.note}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
