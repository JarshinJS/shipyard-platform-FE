const base = "http://same.invalid";

/** Only same-site paths, so ?next= cannot send people to another origin. */
export function safeNext(next: string | null): string {
  if (!next?.startsWith("/") || !URL.canParse(next, base)) return "/";
  // Parsing as the browser does catches `/\host` and tabs or newlines hidden between slashes.
  const url = new URL(next, base);
  const path = url.pathname + url.search + url.hash;
  return url.origin === base && !path.startsWith("//") ? path : "/";
}
