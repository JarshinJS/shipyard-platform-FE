"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { NewProjectButton } from "@/components/new-project";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui";
import { api, errorMessage } from "@/lib/api/client";
import { repoLabel, timeAgo } from "@/lib/format";
import { usePoll } from "@/lib/use-poll";

export default function ProjectsPage() {
  const { data, error, loading, reload } = usePoll(async () => {
    const { data, error } = await api.GET("/projects");
    if (error) throw error;
    return data.items;
  });
  const [query, setQuery] = useState("");
  const projects = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items = [...(data ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return q ? items.filter((p) => p.name.includes(q) || (p.repoUrl ?? "").toLowerCase().includes(q)) : items;
  }, [data, query]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Projects</h1>
          <p className="muted">Each project builds one GitHub repository.</p>
        </div>
        <NewProjectButton />
      </div>

      {error ? <ErrorBanner message={errorMessage(error, "Could not load projects.")} onRetry={() => void reload()} /> : null}

      {loading ? (
        <Skeleton rows={3} />
      ) : data && data.length === 0 ? (
        <EmptyState title="No projects yet" action={<NewProjectButton />}>
          Create your first project from a GitHub repository. It takes about a minute.
        </EmptyState>
      ) : data ? (
        <>
          {data.length > 3 && (
            <input
              className="search"
              type="search"
              placeholder="Search projects…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search projects"
            />
          )}
          <ul className="cards">
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="card card-link">
                  <div className="card-title">
                    <span className="project-icon" aria-hidden>{p.name.slice(0, 1).toUpperCase()}</span>
                    <strong>{p.name}</strong>
                  </div>
                  <div className="muted small mono truncate">{repoLabel(p.repoUrl) ?? "No repository"}</div>
                  <div className="card-foot sys-card-foot muted small">
                    <span className="truncate">⎇ {p.defaultBranch}</span>
                    <span>{p.githubRepoId === null ? "Manual" : "Deploys on push"}</span>
                    <span>Updated {timeAgo(p.updatedAt)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {projects.length === 0 && <p className="muted" role="status">No projects match “{query}”.</p>}
        </>
      ) : null}
    </>
  );
}
