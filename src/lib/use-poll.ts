"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type State<T> = { data: T | undefined; error: unknown; loading: boolean };

/**
 * Loads data, then reloads every `intervalMs` while `shouldPoll(data)` is true
 * and the tab is visible. Returns a `reload` for after mutations.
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

  const reload = useCallback(async () => {
    try {
      const data = await loadRef.current();
      setState({ data, error: undefined, loading: false });
      return data;
    } catch (error) {
      setState((s) => ({ ...s, error, loading: false }));
      return undefined;
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const tick = async () => {
      const data = await reload();
      if (stopped) return;
      if (data !== undefined && pollRef.current(data)) {
        timer = setTimeout(() => {
          if (document.visibilityState === "visible") void tick();
          else document.addEventListener("visibilitychange", () => void tick(), { once: true });
        }, intervalMs);
      }
    };
    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [reload, intervalMs]);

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
