import { api, errorCode, errorMessage, ApiUnreachableError } from "@/lib/api/client";

/** Creates or replaces one variable. Never throws. `stop` means further saves would fail too. */
export async function saveEnvVar(projectId: string, name: string, value: string): Promise<{ error: string; stop: boolean } | null> {
  try {
    const { error } = await api.PUT("/projects/{projectId}/env/{name}", {
      params: { path: { projectId, name } },
      body: { value },
    });
    if (!error) return null;
    const code = errorCode(error);
    return { error: errorMessage(error, "Could not save."), stop: code === "rate_limited" || code === "unauthorized" || code === "not_found" };
  } catch (error) {
    return { error: errorMessage(error, "Could not save."), stop: error instanceof ApiUnreachableError };
  }
}

/** Names the worker sets itself on every build, overriding any project value. */
export const BUILD_OVERRIDES: ReadonlySet<string> = new Set([
  "HOME",
  "CI",
  "npm_config_cache",
  "COREPACK_HOME",
  "COREPACK_ENABLE_DOWNLOAD_PROMPT",
]);

export const MAX_ENV_VARS = 100;
