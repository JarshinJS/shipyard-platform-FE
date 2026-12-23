"use client";

import createClient, { type Middleware } from "openapi-fetch";
import type { components, paths } from "./schema";
import { getSupabase } from "../supabase";

export type Project = components["schemas"]["Project"];
export type Deployment = components["schemas"]["Deployment"];
export type DeploymentStatus = components["schemas"]["DeploymentStatus"];
export type Me = components["schemas"]["Me"];
export type CreateProjectBody = components["schemas"]["CreateProjectBody"];
export type UpdateProjectBody = components["schemas"]["UpdateProjectBody"];
export type ImportProjectBody = components["schemas"]["ImportProjectBody"];
export type GithubRepo = components["schemas"]["GithubRepo"];
export type Alias = components["schemas"]["Alias"];
export type EnvVar = components["schemas"]["EnvVar"];
export type LogLine = components["schemas"]["LogLine"];
export type WorkerStatus = components["schemas"]["WorkerStatus"];
export type ErrorCode = components["schemas"]["ErrorCode"];
export type ApiError = components["schemas"]["ErrorResponse"];

/** The API did not answer: it is down, or a sleeping host is still waking up. */
export class ApiUnreachableError extends Error {
  constructor() {
    super("Can't reach the Shipyard API. It may be waking up; this can take a minute.");
  }
}

const auth: Middleware = {
  async onRequest({ request }) {
    const { data } = await getSupabase().auth.getSession();
    const token = data.session?.access_token;
    if (token) request.headers.set("Authorization", `Bearer ${token}`);
    return request;
  },
  // The API always answers errors as JSON. Anything else on a 5xx comes from the /api proxy or the host.
  onResponse({ response }) {
    if (response.status >= 500 && !response.headers.get("content-type")?.includes("application/json"))
      throw new ApiUnreachableError();
  },
  // fetch() rejects when the network is down.
  onError({ error }) {
    return error instanceof TypeError ? new ApiUnreachableError() : undefined;
  },
};

export const api = createClient<paths>({ baseUrl: "/api" });
api.use(auth);

/** Human-readable message from the shared error shape or a network failure. */
export function errorMessage(error: unknown, fallback = "Something went wrong."): string {
  if (error && typeof error === "object" && "error" in error) {
    const e = (error as ApiError).error;
    const first = e.details?.[0];
    return first ? `${e.message} (${first.path}: ${first.message})` : e.message;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

/** The `code` of the shared error shape, or null for other failures. */
export function errorCode(error: unknown): ErrorCode | null {
  return error && typeof error === "object" && "error" in error ? ((error as ApiError).error?.code ?? null) : null;
}

export const terminalStatuses: readonly DeploymentStatus[] = ["ready", "failed", "canceled"];
export const isTerminal = (s: DeploymentStatus) => terminalStatuses.includes(s);
