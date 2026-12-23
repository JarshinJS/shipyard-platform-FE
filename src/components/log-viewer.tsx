"use client";

import { memo, useCallback, useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { errorMessage, isTerminal, type DeploymentStatus, type LogLine } from "@/lib/api/client";
import { plainText } from "@/lib/log-buffer";
import { useBuildLogs, type LogConnection } from "@/lib/use-build-logs";
import { CHUNK_SIZE, LogChunk } from "./log-line";
import { ErrorBanner } from "./ui";

const connectionLabels: Record<Exclude<LogConnection, "ended">, { label: string; title: string; dot: string }> = {
  live: { label: "Live", title: "New lines appear as they are written", dot: "dot-ready" },
  updating: { label: "Updating", title: "New lines are loaded every few seconds", dot: "dot-uploading" },
  reconnecting: { label: "Reconnecting", title: "The last request failed. Trying again.", dot: "dot-building" },
};

const allText = (lines: readonly LogLine[]) => lines.map((l) => `${plainText(l)}\n`).join("");

function emptyText(status: DeploymentStatus): string {
  if (status === "queued") return "Waiting for a build worker. Output appears here when the build starts.";
  if (!isTerminal(status)) return "Waiting for output…";
  return "This deployment has no log output.";
}

/** Memoized: the page around it renders every second. */
export const LogViewer = memo(function LogViewer({ deploymentId, status }: { deploymentId: string; status: DeploymentStatus }) {
  const { lines, loaded, connection, error, stopped, retry } = useBuildLogs(deploymentId, !isTerminal(status));
  const [filter, setFilter] = useState("");
  const [wrap, setWrap] = useState(true);
  const [times, setTimes] = useState(false);
  const headingId = useId();

  const query = useDeferredValue(filter).trim().toLowerCase();
  const shown = useMemo(
    () => (query ? lines.filter((l) => plainText(l).toLowerCase().includes(query)) : lines),
    [lines, query],
  );

  let body: ReactNode;
  if (lines.length > 0) {
    body = <LogScroller lines={shown} query={query} wrap={wrap} times={times} labelledBy={headingId} />;
  } else if (error) {
    body = <ErrorBanner message={errorMessage(error, "Could not load the build logs.")} onRetry={retry} />;
  } else {
    body = (
      <div className="logs-placeholder" role="status">
        {loaded ? <p className="muted">{emptyText(status)}</p> : <p className="muted"><span className="spinner spinner-sm" /> Loading logs…</p>}
      </div>
    );
  }

  // After the end there is nothing to wait for, except when the history itself fails to load.
  const quiet = connection === "ended" || stopped || (isTerminal(status) && connection !== "reconnecting");
  const state = quiet ? null : connectionLabels[connection];
  return (
    <section className="panel log-panel" aria-labelledby={headingId}>
      <div className="log-head">
        <h2 id={headingId}>Build logs</h2>
        {state && (
          <span className="muted small log-state" title={state.title}>
            <span className={`dot ${state.dot}`} aria-hidden /> {state.label}
          </span>
        )}
        {lines.length > 0 && <LogExport lines={lines} fileName={`deployment-${deploymentId.slice(0, 8)}.txt`} />}
      </div>
      {lines.length > 0 && (
        <div className="log-tools">
          <input
            type="search"
            className="log-filter"
            aria-label="Filter log lines"
            placeholder="Filter lines"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <span className="muted small" role="status">
            {query && (shown.length === 1 ? "1 matching line" : `${shown.length.toLocaleString()} matching lines`)}
          </span>
          <label className="log-check"><input type="checkbox" checked={wrap} onChange={(e) => setWrap(e.target.checked)} /> Wrap lines</label>
          <label className="log-check"><input type="checkbox" checked={times} onChange={(e) => setTimes(e.target.checked)} /> Timestamps</label>
        </div>
      )}
      {body}
      {lines.length > 0 && !!error && (
        <div className="log-notice small" role="alert">
          <span className="text-failed">{errorMessage(error, "Could not load new lines.")}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={retry}>{stopped ? "Retry" : "Retry now"}</button>
        </div>
      )}
      {lines.length > 0 && status === "queued" && (
        <p className="muted small log-notice">The last attempt stopped early. Waiting for a worker to try again.</p>
      )}
    </section>
  );
});

function LogScroller({
  lines,
  query,
  wrap,
  times,
  labelledBy,
}: {
  lines: readonly LogLine[];
  query: string;
  wrap: boolean;
  times: boolean;
  labelledBy: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const lastTop = useRef(0);
  const [follow, setFollow] = useState(true);
  // A filtered list is for reading: it neither follows nor changes the follow mode.
  const pinned = follow && !query;

  const toBottom = useCallback(() => {
    const el = scroller.current;
    if (!el || el.clientHeight === 0) return;
    el.scrollTop = el.scrollHeight;
    lastTop.current = el.scrollTop;
  }, []);

  useLayoutEffect(() => {
    if (pinned) toBottom();
  }, [pinned, lines, wrap, times, toBottom]);

  // Heights of skipped chunks are estimates, and the panel can be resized: stay at the bottom when they change.
  useEffect(() => {
    if (!pinned || !content.current || !scroller.current) return;
    const observer = new ResizeObserver(toBottom);
    observer.observe(content.current);
    observer.observe(scroller.current);
    return () => observer.disconnect();
  }, [pinned, toBottom]);

  const onScroll = () => {
    const el = scroller.current;
    // No height: the page is hidden.
    if (!el || el.clientHeight === 0) return;
    const top = el.scrollTop;
    const up = top < lastTop.current;
    lastTop.current = top;
    if (query) return;
    if (el.scrollHeight - top - el.clientHeight < 24) setFollow(true);
    else if (up) setFollow(false);
  };

  const chunks = useMemo(() => {
    const result: (readonly LogLine[])[] = [];
    for (let i = 0; i < lines.length; i += CHUNK_SIZE) result.push(lines.slice(i, i + CHUNK_SIZE));
    return result;
  }, [lines]);

  return (
    <div className="log-frame">
      <div
        ref={scroller}
        className={`log-scroll ${wrap ? "log-wrap" : ""} ${times ? "log-times" : ""}`}
        onScroll={onScroll}
        tabIndex={0}
        role="region"
        aria-labelledby={labelledBy}
        dir="ltr"
      >
        <div ref={content} className="log-content">
          {chunks.map((chunk, i) => <LogChunk key={i} lines={chunk} query={query} times={times} />)}
          {lines.length === 0 && <p className="muted log-none">No line matches the filter.</p>}
        </div>
      </div>
      {!follow && !query && (
        <button
          type="button"
          className="btn btn-sm log-jump"
          onClick={() => {
            setFollow(true);
            // The button disappears: keep keyboard users in the log.
            scroller.current?.focus({ preventScroll: true });
          }}
        >
          Jump to latest ↓
        </button>
      )}
    </div>
  );
}

function LogExport({ lines, fileName }: { lines: readonly LogLine[]; fileName: string }) {
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(null), 1500);
    return () => clearTimeout(id);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(allText(lines));
      setCopied("ok");
    } catch {
      setCopied("failed");
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([allText(lines)], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  return (
    <span className="log-export">
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copy()} title="Copy all lines">
        <span aria-live="polite">{copied === "ok" ? "Copied" : copied === "failed" ? "Copy failed" : "Copy"}</span>
      </button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={download}>Download .txt</button>
    </span>
  );
}
