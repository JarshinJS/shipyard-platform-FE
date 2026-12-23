"use client";

import { useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { BUILD_OVERRIDES, MAX_ENV_VARS, saveEnvVar } from "@/components/env-save";
import { SecretField } from "@/components/env-secret-field";
import { envNameError, envValueError } from "@/lib/dotenv";

export function AddEnvVarForm({
  projectId,
  names,
  onSaved,
}: {
  projectId: string;
  /** Undefined until the list has loaded. */
  names: ReadonlySet<string> | undefined;
  onSaved: () => Promise<unknown>;
}) {
  const id = useId();
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const visit = useRef(0);

  useLayoutEffect(() => () => {
    visit.current++;
    setName("");
    setValue("");
    setError(null);
    setDone(null);
  }, []);

  const replaces = !!names?.has(name);
  const full = !replaces && (names?.size ?? 0) >= MAX_ENV_VARS;
  const nameError = name ? envNameError(name) : null;
  const valueError = value ? envValueError(value) : null;
  const canSave = !!name && !!value && !nameError && !valueError && !full && !pending;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    const started = visit.current;
    setPending(true);
    setError(null);
    setDone(null);
    const failure = await saveEnvVar(projectId, name, value);
    setPending(false);
    if (!failure) void onSaved();
    // A failure is reported even if the page was left meanwhile; a success note is not.
    if (failure) return setError(`${name}: ${failure.error}`);
    if (visit.current !== started) return;
    setName("");
    setValue("");
    setDone(`${replaces ? "Replaced" : "Added"} ${name}. Deploy again to apply.`);
  }

  return (
    <form className="panel env-form" onSubmit={(e) => void submit(e)} autoComplete="off">
      <fieldset disabled={pending}>
        <div className="field">
          <label htmlFor={`${id}-name`}>Name</label>
          <input
            id={`${id}-name`}
            className="mono"
            value={name}
            placeholder="API_TOKEN"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-invalid={!!nameError}
            aria-describedby={`${id}-note`}
            onChange={(e) => {
              setName(e.target.value.trim());
              setDone(null);
              setError(null);
            }}
          />
          <small id={`${id}-note`} className={nameError || full ? "field-error" : "muted"}>
            {nameError ??
              (full
                ? `A project can have at most ${MAX_ENV_VARS} variables. Delete one first.`
                : BUILD_OVERRIDES.has(name)
                  ? "Builds set this name themselves, so your value will be ignored."
                  : replaces
                    ? "This name already exists. Saving replaces its value."
                    : "Letters, digits and underscores.")}
          </small>
        </div>
        <SecretField
          label="Value"
          value={value}
          error={valueError}
          help="Saved exactly as typed, including spaces and line breaks."
          onChange={(v) => {
            setValue(v);
            setDone(null);
            setError(null);
          }}
        />
      </fieldset>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="env-actions">
        <p className="env-status small" aria-live="polite">{done}</p>
        <button type="button" className="btn btn-ghost" disabled={pending || (!name && !value)} onClick={() => { setName(""); setValue(""); setError(null); }}>
          Clear
        </button>
        <button type="submit" className="btn btn-primary" disabled={!canSave}>
          {pending ? "Saving…" : replaces ? "Replace" : "Add"}
        </button>
      </div>
    </form>
  );
}
