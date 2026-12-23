"use client";

import { useId, useLayoutEffect, useState } from "react";

/** A write-only value input: masked until the user asks to see what they are typing. */
export function SecretField({
  label,
  value,
  onChange,
  error,
  help,
  rows = 3,
  placeholder,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  help?: string;
  rows?: number;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const id = useId();
  const [shown, setShown] = useState(false);
  useLayoutEffect(() => () => setShown(false), []);

  return (
    <div className="field env-secret">
      <div className="env-secret-head">
        <label htmlFor={id}>{label}</label>
        <button type="button" className="btn btn-ghost btn-sm" aria-pressed={shown} aria-controls={id} onClick={() => setShown((s) => !s)}>
          {shown ? "Hide" : "Show"}
        </button>
      </div>
      <textarea
        id={id}
        className={`mono ${shown ? "" : "env-masked"}`}
        rows={rows}
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        aria-invalid={!!error}
        aria-describedby={error || help ? `${id}-help` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {(error || help) && <small id={`${id}-help`} className={error ? "field-error" : "muted"}>{error ?? help}</small>}
    </div>
  );
}
