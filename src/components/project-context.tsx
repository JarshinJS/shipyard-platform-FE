"use client";

import { createContext, useContext } from "react";
import type { Project } from "@/lib/api/client";

type ProjectState = { project: Project; reload: () => Promise<unknown> };
export const ProjectContext = createContext<ProjectState | null>(null);

/** The project of the current /projects/[projectId] route. The layout loads it before rendering pages. */
export function useProject(): ProjectState {
  const value = useContext(ProjectContext);
  if (!value) throw new Error("useProject outside the project layout");
  return value;
}
