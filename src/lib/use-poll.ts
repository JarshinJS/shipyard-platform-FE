"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiUnreachableError, errorCode } from "./api/client";

type State<T> = { data: T | undefined; error: unknown; loading: boolean };

const isTemporary = (error: unknown) =>
  error instanceof ApiUnreachableError ||
  ["unavailable", "rate_limited", "internal"].includes(errorCode(error) ?? "");

/**
 * Loads data, then reloads every `intervalMs` while `shouldPoll(data)` is true
 * and the tab is visible. Retries with backoff while the API is unreachable or
 * rate limited. Returns a `reload` for after mutations. `data` keeps its last
 * value when a reload fails, so check `data` before `error`.
 */
export function usePoll<T>(
  load: () => Promise<T>,
  { intervalMs = 3000, shouldPoll = () => false }: { intervalMs?: number; shouldPoll?: (d: T) => boolean } = {},
) {
  const [state, setState] = useState<State<T>>({ data: undefined, error: undefined, loading: true });
  const loadRef = useRef(load);
  const pollRef = useRef(shouldPoll);
  useEffect(() => {
    loadRef.current = load;
    pollRef.current = shouldPoll;
  });

  const latest = useRef(0);
  const runRef = useRef<(() => Promise<T | undefined>) | null>(null);

  /** Null when a newer request started meanwhile: its answer wins. */
  const attempt = useCallback(async () => {
    const id = ++latest.current;
    try {
      const data = await loadRef.current();
      if (id !== latest.current) return null;
      setState({ data, error: undefined, loading: false });
      return { data };
    } catch (error) {
      if (id !== latest.current) return null;
      setState((s) => ({ ...s, error, loading: false }));
      return { error };
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let failures = 0;
    const run = async () => {
      clearTimeout(timer);
      const result = await attempt();
      if (!result) return undefined;
      let delay: number | null = null;
      if ("error" in result) {
        if (isTemporary(result.error)) delay = Math.min(2000 * 2 ** failures++, 30_000);
      } else {
        failures = 0;
        if (pollRef.current(result.data as T)) delay = intervalMs;
      }
      if (delay !== null && !stopped) timer = setTimeout(resume, delay);
      return result.data;
    };
    const resume = () => {
      document.removeEventListener("visibilitychange", resume);
      if (stopped) return;
      if (document.visibilityState === "visible") void run();
      else document.addEventListener("visibilitychange", resume);
    };
    runRef.current = run;
    void run();
    return () => {
      stopped = true;
      runRef.current = null;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [attempt, intervalMs]);

  // Goes through the running loop, so polling also resumes after an error that had ended it.
  const reload = useCallback(async () => (runRef.current ? runRef.current() : (await attempt())?.data), [attempt]);

  return { ...state, reload };
}

/** Re-renders every `ms` so relative times and running durations stay fresh. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
