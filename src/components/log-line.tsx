import { memo } from "react";
import type { LogLine } from "@/lib/api/client";
import { parseAnsi, plainText } from "@/lib/log-buffer";

export const CHUNK_SIZE = 200;

const streamLabel: Record<LogLine["stream"], string | null> = { stdout: null, stderr: "err", system: "sys" };

const clock = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

function Highlighted({ text, query }: { text: string; query: string }) {
  const parts = [];
  const lower = text.toLowerCase();
  // Lowercasing can change the length of rare characters; then positions do not line up.
  if (lower.length !== text.length) return text;
  let from = 0;
  for (let at = lower.indexOf(query); at !== -1; at = lower.indexOf(query, from)) {
    parts.push(text.slice(from, at), <mark key={at}>{text.slice(at, at + query.length)}</mark>);
    from = at + query.length;
  }
  parts.push(text.slice(from));
  return parts;
}

function Content({ line, query }: { line: LogLine; query: string }) {
  if (query) return <Highlighted text={plainText(line)} query={query} />;
  if (!line.line.includes("\x1b")) return plainText(line);
  return parseAnsi(line.line).map((s, i) => {
    const classes = [s.color !== null && `log-c${s.color}`, s.bold && "log-bold", s.dim && "log-dim"].filter(Boolean);
    return classes.length > 0 ? <span key={i} className={classes.join(" ")}>{s.text}</span> : s.text;
  });
}

/**
 * A block of lines that the browser skips while it is off screen (`content-visibility`).
 * Numbers and times are generated content, so selecting text copies only the log.
 */
export const LogChunk = memo(
  function LogChunk({ lines, query, times }: { lines: readonly LogLine[]; query: string; times: boolean }) {
    return (
      <div className="log-chunk" style={{ containIntrinsicBlockSize: `auto ${lines.length * 20}px` }}>
        {lines.map((l) => {
          const label = streamLabel[l.stream];
          return (
            <div key={l.seq} className={`log-line log-${l.stream}`} data-n={l.seq} data-t={times ? clock.format(new Date(l.ts)) : undefined}>
              {label && <span className="log-tag">{label} </span>}
              <Content line={l} query={query} />
            </div>
          );
        })}
      </div>
    );
  },
  (a, b) =>
    a.query === b.query && a.times === b.times && a.lines.length === b.lines.length && a.lines.every((l, i) => l === b.lines[i]),
);
