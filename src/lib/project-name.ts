// Mirrors NewProjectName in the backend contracts.
export const MAX_NAME_LENGTH = 40;
const NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// `<project>-pr-<n>` and `<project>-<8 hex>` are deployment URL names.
const RESERVED_SUFFIX_RE = /-(pr-\d+|[0-9a-f]{8})$/;

/** Why the API would refuse this name, or null if it is fine. */
export function nameProblem(name: string): string | null {
  if (name.length > MAX_NAME_LENGTH) return `At most ${MAX_NAME_LENGTH} characters`;
  if (!NAME_RE.test(name)) return "Lowercase letters, digits and single hyphens";
  if (RESERVED_SUFFIX_RE.test(name)) return "Can't end in -pr-<number> or -<8 hex characters>; deployment URLs use those";
  return null;
}

/** "me/My_Site" or "https://github.com/me/My_Site.git" → "my-site". Returns a valid name or "". */
export function nameFromRepo(repo: string): string {
  const last = repo.replace(/\/+$/, "").replace(/\.git$/, "").split("/").pop() ?? "";
  let name = last
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, MAX_NAME_LENGTH)
    .replace(/-+$/, "");
  while (RESERVED_SUFFIX_RE.test(name)) name = name.replace(RESERVED_SUFFIX_RE, "");
  return name;
}
