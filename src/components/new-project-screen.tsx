"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Activity, useId, useLayoutEffect, useRef, useState } from "react";
import { ImportRepository } from "./new-project-import";
import { FromUrl } from "./new-project-url";

const modes = [
  { value: "import", label: "Import from GitHub" },
  { value: "url", label: "Public repository URL" },
] as const;

export function NewProjectScreen() {
  const router = useRouter();
  const mode = useSearchParams().get("mode") === "url" ? "url" : "import";
  // Unique per instance: Next.js keeps visited pages in the DOM, and radios group by name.
  const group = useId();

  // Visited pages keep their state, so start over once a project has been created.
  const created = useRef(false);
  const [run, setRun] = useState(0);
  useLayoutEffect(
    () => () => {
      if (!created.current) return;
      created.current = false;
      setRun((n) => n + 1);
    },
    [],
  );
  const onCreated = () => {
    created.current = true;
  };
  const select = (value: "import" | "url") => router.replace(value === "url" ? "/new?mode=url" : "/new", { scroll: false });

  return (
    <div className="np">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Projects</Link>
        <span aria-hidden>/</span>
        <span>New</span>
      </nav>
      <div className="page-head">
        <div>
          <h1>New project</h1>
          <p className="muted">Point Shipyard at a GitHub repository. You can deploy right after.</p>
        </div>
      </div>

      <fieldset className="np-switch">
        <legend className="np-hidden">How to add the repository</legend>
        {modes.map((m) => (
          <label key={m.value} className="np-option">
            <input type="radio" name={group} value={m.value} checked={mode === m.value} onChange={() => select(m.value)} />
            <span>{m.label}</span>
          </label>
        ))}
      </fieldset>

      <Activity key={`import-${run}`} mode={mode === "import" ? "visible" : "hidden"}>
        <ImportRepository onCreated={onCreated} onUseUrl={() => select("url")} />
      </Activity>
      <Activity key={`url-${run}`} mode={mode === "url" ? "visible" : "hidden"}>
        <FromUrl onCreated={onCreated} />
      </Activity>
    </div>
  );
}
