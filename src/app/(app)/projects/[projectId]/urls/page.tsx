"use client";

import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { useProjectDeployments } from "@/components/production-data";
import { useProject } from "@/components/project-context";
import { CopyButton, ErrorBanner, Skeleton } from "@/components/ui";
import { errorMessage, type Alias, type Deployment } from "@/lib/api/client";
import { shortSha, timeAgo } from "@/lib/format";
import { useNow } from "@/lib/use-poll";

const PERMANENT_SHOWN = 5;

const groups: { kind: Alias["kind"]; title: string; about: string; empty: string }[] = [
  {
    kind: "production",
    title: "Production",
    about: "The main URL. It follows new ready deployments of the default branch, and moves when you promote or roll back.",
    empty: "No production URL yet.",
  },
  {
    kind: "preview",
    title: "Pull requests",
    about: "One URL per pull request, following its newest ready deployment.",
    empty: "No pull request previews yet.",
  },
  {
    kind: "deployment",
    title: "Permanent deployment URLs",
    about: "Every ready deployment gets its own URL that always serves that build.",
    empty: "No deployment has become ready yet.",
  },
];

export default function UrlsPage() {
  const { project: p } = useProject();
  const { data, error, reload } = useProjectDeployments(p.id);
  const now = useNow(30_000);
  const [showAll, setShowAll] = useState(false);
  useLayoutEffect(() => () => setShowAll(false), []);

  if (!data)
    return error ? (
      <ErrorBanner message={errorMessage(error, "Could not load URLs.")} onRetry={() => void reload()} />
    ) : (
      <Skeleton rows={3} />
    );

  const byId = new Map<string, Deployment>(data.deployments.map((d) => [d.id, d]));

  return (
    <>
      {error ? <ErrorBanner message={errorMessage(error, "Could not refresh URLs.")} onRetry={() => void reload()} /> : null}
      {data.aliases.some((a) => a.url === null) && (
        <div className="banner banner-warn" role="status">
          <span>Public URLs are not configured yet (the API needs EDGE_PUBLIC_URL). Alias names are shown instead.</span>
        </div>
      )}
      {groups.map((g) => {
        // The API lists the most recently updated first.
        const all = data.aliases.filter((a) => a.kind === g.kind);
        const shown = g.kind === "deployment" && !showAll ? all.slice(0, PERMANENT_SHOWN) : all;
        return (
          <section key={g.kind} className="project-url-group">
            <h2>{g.title}</h2>
            <p className="muted small">{g.about}</p>
            {all.length === 0 ? (
              <p className="project-url-empty muted">{g.empty}</p>
            ) : (
              <ul className="rows">
                {shown.map((a) => {
                  const d = byId.get(a.deploymentId);
                  return (
                    <li key={a.name} className="project-alias">
                      <div className="project-alias-main">
                        {a.url ? (
                          <a className="project-url mono link" href={a.url} target="_blank" rel="noreferrer">{a.url}</a>
                        ) : (
                          <span className="project-url mono">{a.name}</span>
                        )}
                        <span className="muted small">
                          Deployment <Link className="mono link" href={`/deployments/${a.deploymentId}`}>{a.deploymentId.slice(0, 8)}</Link>
                          {d?.branch && <> · ⎇ {d.branch}</>}
                          {d?.commitSha && <> · <span className="mono">{shortSha(d.commitSha)}</span></>}
                          {" · "}updated {timeAgo(a.updatedAt, now)}
                        </span>
                      </div>
                      {a.url && <CopyButton value={a.url} />}
                    </li>
                  );
                })}
              </ul>
            )}
            {all.length > PERMANENT_SHOWN && g.kind === "deployment" && (
              <button type="button" className="btn btn-sm project-show-all" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
                {showAll ? "Show fewer" : `Show all (${all.length})`}
              </button>
            )}
          </section>
        );
      })}
    </>
  );
}
