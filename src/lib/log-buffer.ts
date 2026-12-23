import type { LogLine } from "./api/client";

// Pure logic of the log viewer: merging by `seq`, and turning untrusted lines into text.

export type LogState = {
  /** Sorted by `seq`, no duplicates. */
  readonly lines: readonly LogLine[];
  /** Everything up to this `seq` is known. Pass it as `after`. Never past a gap that REST has not confirmed. */
  readonly cursor: number;
};

export const emptyLog: LogState = { lines: [], cursor: 0 };

/** Index of the first line with a `seq` above `seq`. */
function upperBound(lines: readonly LogLine[], seq: number): number {
  let low = 0;
  let high = lines.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (lines[mid].seq <= seq) low = mid + 1;
    else high = mid;
  }
  return low;
}

const sameLine = (a: LogLine, b: LogLine) => a.line === b.line && a.stream === b.stream;

/** Merges sorted lists. On an equal `seq` the current object stays, unless `replace` and the content differs. */
function mergeLines(current: readonly LogLine[], incoming: readonly LogLine[], replace: boolean): readonly LogLine[] {
  const sorted = incoming.every((l, i) => i === 0 || incoming[i - 1].seq < l.seq)
    ? incoming
    : [...incoming].sort((a, b) => a.seq - b.seq);
  if (sorted.length === 0) return current;
  const start = upperBound(current, sorted[0].seq - 1);
  const merged = current.slice(0, start);
  let changed = false;
  let i = start;
  for (const line of sorted) {
    while (i < current.length && current[i].seq < line.seq) merged.push(current[i++]);
    const known = i < current.length && current[i].seq === line.seq ? current[i++] : undefined;
    if (known) {
      const swap = replace && !sameLine(known, line);
      merged.push(swap ? line : known);
      changed ||= swap;
    } else if (merged.at(-1)?.seq !== line.seq) {
      merged.push(line);
      changed = true;
    }
  }
  while (i < current.length) merged.push(current[i++]);
  return changed ? merged : current;
}

/** Moves the cursor over lines that follow it without a gap. */
function advance(lines: readonly LogLine[], cursor: number): number {
  for (let i = upperBound(lines, cursor); i < lines.length && lines[i].seq === cursor + 1; i++) cursor++;
  return cursor;
}

function next(state: LogState, lines: readonly LogLine[], cursor: number): LogState {
  const moved = advance(lines, cursor);
  return lines === state.lines && moved === state.cursor ? state : { lines, cursor: moved };
}

/** Adds a REST page. The API reads in order, so everything up to `nextAfter` is now known, gaps included. */
export function addPage(state: LogState, page: { items: readonly LogLine[]; nextAfter: number }): LogState {
  return next(state, mergeLines(state.lines, page.items, true), Math.max(state.cursor, page.nextAfter));
}

/** Adds Realtime rows, in any order. */
export function addLive(state: LogState, rows: readonly LogLine[]): LogState {
  return next(state, mergeLines(state.lines, rows, false), state.cursor);
}

/** True if lines are shown that REST must still confirm, because something before them is missing. */
export const hasGap = (state: LogState) => (state.lines.at(-1)?.seq ?? 0) > state.cursor;

const isStream = (v: unknown): v is LogLine["stream"] => v === "stdout" || v === "stderr" || v === "system";

/** A `build_logs` row from Realtime, or null if it is not a valid row of this deployment. */
export function parseLiveRow(row: unknown, deploymentId: string): LogLine | null {
  if (!row || typeof row !== "object") return null;
  const { deployment_id, seq: rawSeq, stream, line, ts } = row as Record<string, unknown>;
  if (deployment_id !== deploymentId || !isStream(stream) || typeof line !== "string" || typeof ts !== "string") return null;
  const seq = typeof rawSeq === "string" && /^\d+$/.test(rawSeq) ? Number(rawSeq) : rawSeq;
  if (typeof seq !== "number" || !Number.isSafeInteger(seq) || seq < 1) return null;
  const time = Date.parse(ts);
  if (Number.isNaN(time)) return null;
  return { seq, stream, line, ts: new Date(time).toISOString() };
}

export type AnsiSegment = { text: string; color: number | null; bold: boolean; dim: boolean };

// CSI, then OSC (ended by BEL or ST), then other two-character escapes.
const ESCAPE = /\x1b\[([0-?]*)[ -/]*([@-~])|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)?|\x1b[ -/]*[0-~]?/g;
const CONTROL = /[\x00-\x08\x0b-\x1f\x7f-\x9f]/g;

/** Splits a line into styled text. Knows the 16 standard text colours, bold and dim; drops every other escape code. */
export function parseAnsi(raw: string): AnsiSegment[] {
  // A carriage return redraws the line (progress bars): keep what was drawn last.
  const line = raw.includes("\r") ? (raw.split("\r").findLast((part) => part !== "") ?? "") : raw;
  const segments: AnsiSegment[] = [];
  let style: Omit<AnsiSegment, "text"> = { color: null, bold: false, dim: false };
  const push = (part: string) => {
    const text = part.replace(CONTROL, "");
    if (text) segments.push({ text, ...style });
  };
  let from = 0;
  for (const match of line.matchAll(ESCAPE)) {
    push(line.slice(from, match.index));
    from = match.index + match[0].length;
    if (match[2] === "m") style = applySgr(style, match[1]);
  }
  push(line.slice(from));
  return segments;
}

function applySgr(style: Omit<AnsiSegment, "text">, params: string): Omit<AnsiSegment, "text"> {
  const codes = params.split(";").map(Number);
  let { color, bold, dim } = style;
  for (let i = 0; i < codes.length; i++) {
    const c = codes[i];
    if (c === 0) [color, bold, dim] = [null, false, false];
    else if (c === 1) bold = true;
    else if (c === 2) dim = true;
    else if (c === 22) [bold, dim] = [false, false];
    else if (c >= 30 && c <= 37) color = c - 30;
    else if (c >= 90 && c <= 97) color = c - 90 + 8;
    else if (c === 39) color = null;
    else if (c === 38 || c === 48) {
      // Extended colours take arguments: 5;n or 2;r;g;b.
      const indexed = codes[i + 1] === 5;
      if (c === 38) color = indexed && codes[i + 2] < 16 ? codes[i + 2] : null;
      i += indexed ? 2 : 4;
    }
  }
  return { color, bold, dim };
}

const plainCache = new WeakMap<LogLine, string>();

/** The line without escape codes, as shown. */
export function plainText(line: LogLine): string {
  let text = plainCache.get(line);
  if (text === undefined) {
    text = parseAnsi(line.line).map((s) => s.text).join("");
    plainCache.set(line, text);
  }
  return text;
}
