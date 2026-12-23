export const ENV_NAME_MAX = 128;
export const ENV_VALUE_MAX = 32_768;
const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** The API's rule for a variable name, or null if the name passes it. */
export function envNameError(name: string): string | null {
  if (name.length > ENV_NAME_MAX) return `Name must be ${ENV_NAME_MAX} characters or fewer`;
  return NAME_RE.test(name) ? null : "Use letters, digits and underscores, not starting with a digit";
}

export function envValueError(value: string): string | null {
  if (value === "") return "Value cannot be empty";
  if (value.length > ENV_VALUE_MAX) return `Value must be ${ENV_VALUE_MAX} characters or fewer`;
  return value.includes("\0") ? "Value cannot contain a NUL character" : null;
}

export type DotenvEntry = { name: string; value: string };
/** `name` is set only when it is a valid name. Line contents are never included: they may be secret. */
export type DotenvProblem = { line: number; name?: string; reason: string };
export type DotenvResult = { entries: DotenvEntry[]; problems: DotenvProblem[]; duplicates: string[] };

const ESCAPES: Record<string, string> = { n: "\n", r: "\r", '"': '"', "\\": "\\" };

/** Index of the closing quote at or after `from`, or -1. Only double quotes can be escaped. */
function closingQuote(text: string, from: number, quote: string): number {
  for (let i = from; i < text.length; i++) {
    if (quote === '"' && text[i] === "\\") i++;
    else if (text[i] === quote) return i;
  }
  return -1;
}

/** Parses .env text. A name that appears twice keeps its last value. */
export function parseDotenv(input: string): DotenvResult {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const values = new Map<string, string>();
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  const problems: DotenvProblem[] = [];
  const lineEnd = (from: number) => {
    const i = text.indexOf("\n", from);
    return i === -1 ? text.length : i;
  };

  let pos = 0;
  let line = 1;
  while (pos < text.length) {
    const start = pos;
    const startLine = line;
    let end = lineEnd(pos);
    pos = end + 1;
    line++;

    const raw = text.slice(start, end);
    if (/^\s*(#|$)/.test(raw)) continue;
    const eq = raw.indexOf("=");
    if (eq === -1) {
      problems.push({ line: startLine, reason: "No = sign" });
      continue;
    }
    const name = raw.slice(0, eq).trim().replace(/^export\s+/, "");
    const nameError = envNameError(name);
    const rest = raw.slice(eq + 1);
    const lead = rest.length - rest.trimStart().length;
    const quote = rest[lead];

    let value: string;
    let trailing: string | null = null;
    if (quote === '"' || quote === "'") {
      const open = start + eq + 1 + lead;
      const close = closingQuote(text, open + 1, quote);
      if (close === -1) {
        // What follows may be the rest of a secret, so none of it is read as variables.
        problems.push({ line: startLine, reason: "Quote is never closed. Nothing from this line on was read." });
        break;
      }
      const body = text.slice(open + 1, close);
      value = quote === '"' ? body.replace(/\\([nr"\\])/g, (_, c: string) => ESCAPES[c] ?? c) : body;
      const newlines = body.split("\n").length - 1;
      line += newlines;
      end = lineEnd(close);
      pos = end + 1;
      const after = text.slice(close + 1, end);
      if (!/^\s*(#.*)?$/.test(after)) {
        trailing = "Text after the closing quote";
        if (newlines > 0) {
          problems.push({ line: startLine, reason: `${trailing}. Nothing from this line on was read.` });
          break;
        }
      }
    } else {
      // "#" starts a comment only after whitespace, so values such as a#b or #fff survive.
      value = rest.replace(/\s#.*$/, "").trim();
    }

    if (nameError) {
      problems.push({ line: startLine, reason: "Invalid name" });
      continue;
    }
    if (seen.has(name)) duplicates.add(name);
    seen.add(name);
    const error = trailing ?? envValueError(value);
    if (error) {
      values.delete(name);
      problems.push({ line: startLine, name, reason: error });
    } else values.set(name, value);
  }

  return {
    entries: Array.from(values, ([name, value]) => ({ name, value })),
    problems,
    duplicates: [...duplicates],
  };
}
