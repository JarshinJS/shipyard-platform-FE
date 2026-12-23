"use client";

import { useState } from "react";
import { api } from "@/lib/api/client";
import { nameFromRepo } from "@/lib/project-name";
import { ConfigureForm } from "./new-project-form";

const REPO_RE = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+?(\.git)?\/?$/;

export function FromUrl({ onCreated }: { onCreated: () => void }) {
  const [url, setUrl] = useState("");
  const repoUrl = url.trim().replace(/\/$/, "");
  const valid = REPO_RE.test(repoUrl);
  const invalid = !!repoUrl && !valid;

  return (
    <section className="panel">
      <p className="muted">
        Works with public repositories. These projects do not deploy on push: you start each deployment yourself.
      </p>
      <ConfigureForm
        suggestedName={valid ? nameFromRepo(repoUrl) : ""}
        branchPlaceholder="main"
        ready={valid}
        create={(settings) => api.POST("/projects", { body: { ...settings, repoUrl } })}
        onCreated={onCreated}
      >
        <label className="field">
          <span>Repository URL</span>
          <input
            type="url"
            placeholder="https://github.com/owner/repo"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            aria-invalid={invalid}
            required
          />
          {invalid && <small className="field-error">Use a URL like https://github.com/owner/repo</small>}
        </label>
      </ConfigureForm>
    </section>
  );
}
