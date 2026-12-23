"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { DeployButton } from "@/components/deploy-button";
import { ProjectContext } from "@/components/project-context";
import { ErrorBanner, Skeleton } from "@/components/ui";
import { api, errorMessage } from "@/lib/api/client";
import { repoLabel } from "@/lib/format";
import { usePoll } from "@/lib/use-poll";

const tabs = [
  { path: "", label: "Overview" },
  { path: "/urls", label: "URLs" },
  { path: "/env", label: "Environment variables" },
  { path: "/settings", label: "Settings" },
];

export default function ProjectLayout({ children }: { children: ReactNode }) {
  const { projectId } = useParams<{ projectId: string }>();
  const pathname = usePathname();
  const { data: p, error, reload } = usePoll(async () => {
    const { data, error } = await api.GET("/projects/{projectId}", { params: { path: { projectId } } });
    if (error) throw error;
    return data;
  });
  const base = `/projects/${projectId}`;

  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Projects</Link>
        {p && <><span aria-hidden>/</span><span>{p.name}</span></>}
      </nav>
      {!p ? (
        error ? (
          <ErrorBanner message={errorMessage(error, "Could not load this project.")} onRetry={() => void reload()} />
        ) : (
          <Skeleton rows={4} />
        )
      ) : (
        <ProjectContext value={{ project: p, reload }}>
          <div className="page-head">
            <div>
              <h1>{p.name}</h1>
              {p.repoUrl ? (
                <a className="muted mono small link" href={p.repoUrl} target="_blank" rel="noreferrer">
                  {repoLabel(p.repoUrl)} ↗
                </a>
              ) : (
                <span className="muted small">No repository connected</span>
              )}
            </div>
            <DeployButton project={p} />
          </div>
          <nav className="tabs" aria-label="Project">
            {tabs.map((t) => {
              const active = pathname === base + t.path;
              return (
                <Link key={t.path} href={base + t.path} className={`tab ${active ? "tab-active" : ""}`} aria-current={active ? "page" : undefined}>
                  {t.label}
                </Link>
              );
            })}
          </nav>
          {children}
        </ProjectContext>
      )}
    </>
  );
}
