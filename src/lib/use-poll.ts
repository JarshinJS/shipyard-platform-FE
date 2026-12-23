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

  const attempt = useCallback(async () => {
    try {
      const data = await loadRef.current();
      setState({ data, error: undefined, loading: false });
      return { data };
    } catch (error) {
      setState((s) => ({ ...s, error, loading: false }));
      return { error };
    }
  }, []);
  const reload = useCallback(async () => (await attempt()).data, [attempt]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let failures = 0;
    const tick = async () => {
      const result = await attempt();
      if (stopped) return;
      let delay: number | null = null;
      if ("error" in result) {
        if (isTemporary(result.error)) delay = Math.min(2000 * 2 ** failures++, 30_000);
      } else {
        failures = 0;
        if (pollRef.current(result.data as T)) delay = intervalMs;
      }
      if (delay !== null) timer = setTimeout(resume, delay);
    };
    const resume = () => {
      document.removeEventListener("visibilitychange", resume);
      if (stopped) return;
      if (document.visibilityState === "visible") void tick();
      else document.addEventListener("visibilitychange", resume);
    };
    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [attempt, intervalMs]);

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
