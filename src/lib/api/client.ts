"use client";

import createClient, { type Middleware } from "openapi-fetch";
import type { components, paths } from "./schema";
import { getSupabase } from "../supabase";

export type Project = components["schemas"]["Project"];
export type Deployment = components["schemas"]["Deployment"];
export type DeploymentStatus = components["schemas"]["DeploymentStatus"];
export type Me = components["schemas"]["Me"];
export type CreateProjectBody = components["schemas"]["CreateProjectBody"];
export type ApiError = components["schemas"]["ErrorResponse"];

const auth: Middleware = {
  async onRequest({ request }) {
    const { data } = await getSupabase().auth.getSession();
    const token = data.session?.access_token;
    if (token) request.headers.set("Authorization", `Bearer ${token}`);
    return request;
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
  // fetch() rejects, or the /api proxy returns a bare 500, when the API is down.
  if (error instanceof TypeError) return "Can't reach the Shipyard API. It may be starting up; try again in a minute.";
  if (error instanceof Error) return error.message;
  return fallback;
}

export const terminalStatuses: readonly DeploymentStatus[] = ["ready", "failed", "canceled"];
export const isTerminal = (s: DeploymentStatus) => terminalStatuses.includes(s);
