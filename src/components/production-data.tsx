"use client";

import { api, isTerminal, type Alias, type Deployment } from "@/lib/api/client";
import { usePoll } from "@/lib/use-poll";

/** The most the deployments route returns. */
export const DEPLOYMENT_LIMIT = 100;

export type ProjectDeployments = {
  /** Newest first. */
  deployments: Deployment[];
  aliases: Alias[];
  /** The deployment production points to, also when it is older than the listed ones. */
  production: Deployment | undefined;
};

/** Deployments and aliases of a project, refreshed while any deployment is in progress. */
export function useProjectDeployments(projectId: string) {
  return usePoll<ProjectDeployments>(
    async () => {
      const params = { params: { path: { projectId } } };
      // In this order: aliases move in the same transaction that marks a deployment ready,
      // so reading them second never shows them older than the list.
      const list = await api.GET("/projects/{projectId}/deployments", params);
      if (list.error) throw list.error;
      const aliases = await api.GET("/projects/{projectId}/aliases", params);
      if (aliases.error) throw aliases.error;

      const deployments = [...list.data.items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const id = aliases.data.items.find((a) => a.kind === "production")?.deploymentId;
      let production = deployments.find((d) => d.id === id);
      if (id && !production) {
        const one = await api.GET("/deployments/{deploymentId}", { params: { path: { deploymentId: id } } });
        if (one.error) throw one.error;
        production = one.data;
      }
      return { deployments, aliases: aliases.data.items, production };
    },
    { intervalMs: 3000, shouldPoll: (d) => d.deployments.some((x) => !isTerminal(x.status)) },
  );
}
