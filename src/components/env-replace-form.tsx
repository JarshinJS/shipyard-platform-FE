"use client";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { saveEnvVar } from "@/components/env-save";
import { SecretField } from "@/components/env-secret-field";
import { envValueError } from "@/lib/dotenv";

/** Mount only while its dialog is open: unmounting discards the typed value. */
export function ReplaceEnvVarForm({
  projectId,
  name,
  onCancel,
  onSaved,
}: {
  projectId: string;
  name: string;
  onCancel: () => void;
  /** `stillOpen` is false if the dialog was closed while saving. */
  onSaved: (stillOpen: boolean) => void;
}) {
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = useRef(false);
  useLayoutEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
      setValue("");
    };
  }, []);

  const valueError = value ? envValueError(value) : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!value || valueError || pending) return;
    setPending(true);
    setError(null);
    const failure = await saveEnvVar(projectId, name, value);
    setPending(false);
    if (failure) return setError(failure.error);
    setValue("");
    onSaved(open.current);
  }

  return (
    <form className="form" onSubmit={(e) => void submit(e)} autoComplete="off">
      <SecretField label="New value" value={value} onChange={setValue} error={valueError} help="The current value cannot be shown." autoFocus />
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={pending || !value || !!valueError}>
          {pending ? "Saving…" : "Replace"}
        </button>
      </div>
    </form>
  );
}
