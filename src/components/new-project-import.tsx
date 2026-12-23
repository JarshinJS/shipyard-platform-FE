"use client";

import { useState } from "react";
import { api, errorCode, errorMessage, type GithubRepo } from "@/lib/api/client";
import { githubAppInstallUrl } from "@/lib/config";
import { nameFromRepo } from "@/lib/project-name";
import { usePoll } from "@/lib/use-poll";
import { ConfigureForm } from "./new-project-form";
import { EmptyState, ErrorBanner, Skeleton } from "./ui";

export function ImportRepository({ onCreated, onUseUrl }: { onCreated: () => void; onUseUrl: () => void }) {
  const { data, error, loading, reload } = usePoll(async () => {
    const { data, error } = await api.GET("/github/repos");
    if (error) throw error;
    return data;
  });
  const [selected, setSelected] = useState<GithubRepo | null>(null);
  const [returned, setReturned] = useState(false);
  const [query, setQuery] = useState("");
  const [checking, setChecking] = useState(false);

  async function checkAgain() {
    setChecking(true);
    await reload();
    setChecking(false);
  }

  if (selected) {
    return (
      <section className="panel">
        <div className="np-chosen">
          <h2 className="mono">{selected.fullName}</h2>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setSelected(null);
              setReturned(true);
            }}
          >
            Choose another
          </button>
        </div>
        <p className="muted">Deploys on every push, and pull requests get preview URLs.</p>
        <ConfigureForm
          key={selected.id}
          autoFocus
          suggestedName={nameFromRepo(selected.fullName)}
          branchPlaceholder={selected.defaultBranch}
          create={(settings) => api.POST("/projects/import", { body: { ...settings, repoId: selected.id } })}
          onCreated={onCreated}
        />
      </section>
    );
  }

  const unavailable = errorCode(error) === "unavailable";

  if (!data) {
    if (loading) return <Skeleton rows={4} />;
    if (!unavailable) return <ErrorBanner message={errorMessage(error, "Could not load your repositories.")} onRetry={() => void reload()} />;
    return (
      <div role="alert">
        <EmptyState
          title="GitHub import is unavailable"
          action={
            <div className="np-actions">
              <button type="button" className="btn btn-primary" onClick={onUseUrl}>
                Use a repository URL
              </button>
              <button type="button" className="btn" onClick={() => void checkAgain()} disabled={checking}>
                {checking ? "Checking…" : "Check again"}
              </button>
            </div>
          }
        >
          GitHub is down or not set up on this server. You can still add a public repository by its URL.
        </EmptyState>
      </div>
    );
  }

  const stale = error ? <ErrorBanner message={errorMessage(error, "Could not refresh your repositories.")} onRetry={() => void reload()} /> : null;

  if (!data.installed || data.items.length === 0) {
    const installUrl = githubAppInstallUrl();
    return (
      <>
        {stale}
        <EmptyState
          title={data.installed ? "No repositories shared yet" : "Install the GitHub App"}
          action={
            <div className="np-actions">
              {installUrl && (
                <a className="btn btn-primary" href={installUrl} target="_blank" rel="noreferrer">
                  {data.installed ? "Change repository access" : "Install GitHub App"} ↗
                </a>
              )}
              <button type="button" className="btn" onClick={() => void checkAgain()} disabled={checking}>
                {checking ? "Checking…" : "Check again"}
              </button>
            </div>
          }
        >
          {data.installed
            ? "The GitHub App is installed, but it can't see any repository. Give it access to the ones you want to import in its GitHub settings."
            : "To import repositories, install Shipyard's GitHub App on your personal GitHub account."}
        </EmptyState>
      </>
    );
  }

  const q = query.trim().toLowerCase();
  const repos = q ? data.items.filter((r) => r.fullName.toLowerCase().includes(q)) : data.items;

  return (
    <>
      {stale}
      <p className="muted np-intro">Imported projects deploy on every push, and pull requests get preview URLs.</p>
      <input
        className="np-search"
        type="search"
        placeholder="Search repositories…"
        aria-label="Search repositories"
        autoFocus={returned}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {repos.length === 0 ? (
        <p className="muted" role="status">No repositories match “{query}”.</p>
      ) : (
        <ul className="rows">
          {repos.map((r) => (
            <li key={r.id}>
              <button type="button" className="np-repo" onClick={() => setSelected(r)}>
                <span className="np-repo-name">
                  <strong>{r.fullName}</strong>
                  {r.private && <span className="badge">Private</span>}
                </span>
                <span className="muted small mono">⎇ {r.defaultBranch}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
