import { CopyButton } from "@/components/ui";
import type { Project } from "@/lib/api/client";
import { absoluteTime, repoLabel } from "@/lib/format";

export function ProjectInfo({ project: p }: { project: Project }) {
  return (
    <dl className="panel st-info">
      <div>
        <dt>Project name</dt>
        <dd className="mono">{p.name}</dd>
        <dd className="muted small">Used in the production URL. It cannot be changed.</dd>
      </div>
      <div>
        <dt>Project ID</dt>
        <dd className="st-id"><span className="mono">{p.id}</span> <CopyButton value={p.id} /></dd>
      </div>
      <div>
        <dt>Repository</dt>
        <dd>
          {p.repoUrl ? (
            <a className="mono link" href={p.repoUrl} target="_blank" rel="noreferrer">{repoLabel(p.repoUrl)} ↗</a>
          ) : (
            <span className="muted">None</span>
          )}
        </dd>
      </div>
      <div>
        <dt>Created</dt>
        <dd>{absoluteTime(p.createdAt)}</dd>
      </div>
      <div>
        <dt>Git connection</dt>
        <dd>{p.githubRepoId !== null ? "GitHub App connected. Deploys on push." : "Manual deploys only."}</dd>
      </div>
    </dl>
  );
}
