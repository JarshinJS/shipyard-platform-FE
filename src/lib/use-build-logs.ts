"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorCode, type LogLine } from "./api/client";
import { addLive, addPage, emptyLog, hasGap, parseLiveRow, type LogState } from "./log-buffer";
import { getSupabase } from "./supabase";

const PAGE_SIZE = 1000;
const POLL_MS = 2_000;
const POLL_SUBSCRIBED_MS = 10_000;
/** Realtime rows are collected this long before a render. */
const FLUSH_MS = 150;
/** Second look after the deployment finished, for rows that land late. */
const LAST_LOOK_MS = 2_500;

const backoff = (failures: number, firstMs: number, maxMs: number) => Math.min(firstMs * 2 ** (failures - 1), maxMs);

/** Trying again cannot help. */
const isPermanent = (error: unknown) =>
  ["not_found", "forbidden", "unauthorized", "bad_request"].includes(errorCode(error) ?? "");

/** live: rows arrive over Realtime. updating: REST only. reconnecting: the last request failed. ended: nothing more to load. */
export type LogConnection = "live" | "updating" | "reconnecting" | "ended";

type View = {
  id: string;
  lines: readonly LogLine[];
  /** The first history load succeeded. */
  loaded: boolean;
  connection: LogConnection;
  error: unknown;
  /** Loading stopped after a permanent error; only `retry` starts it again. */
  stopped: boolean;
};

/** What survives hiding the page and the change from running to finished. */
type Saved = { id: string; log: LogState; loaded: boolean; wasRunning: boolean; complete: boolean };

const newSaved = (id: string): Saved => ({ id, log: emptyLog, loaded: false, wasRunning: false, complete: false });
const newView = (id: string): View => ({ id, lines: [], loaded: false, connection: "updating", error: undefined, stopped: false });

// `channel(topic)` returns an existing channel for a known topic, even one that is leaving. Topics must be unique.
let topicCount = 0;

/**
 * Build log of a deployment. REST is the source of truth; while `running`, Realtime
 * shows new rows sooner and REST polling fills whatever Realtime misses.
 */
export function useBuildLogs(deploymentId: string, running: boolean) {
  const [view, setView] = useState<View>(() => newView(deploymentId));
  const [attempt, setAttempt] = useState(0);
  const savedRef = useRef<Saved | null>(null);

  useEffect(() => {
    if (savedRef.current?.id !== deploymentId) savedRef.current = newSaved(deploymentId);
    const saved = savedRef.current;
    if (running) saved.wasRunning = true;
    else if (saved.complete) return;

    const abort = new AbortController();
    let stopped = false;
    let busy = false;
    let again = false;
    let failures = 0;
    let lastLookDone = !saved.wasRunning;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let dueAt = Infinity;
    let flushTimer: ReturnType<typeof setTimeout> | undefined;
    let pending: LogLine[] = [];
    let channel: RealtimeChannel | undefined;
    let subscribed = false;
    let subscribeStarted = false;
    let resubscribeTimer: ReturnType<typeof setTimeout> | undefined;
    let closures = 0;

    const publish = (error?: unknown, gaveUp = false) =>
      setView({
        id: deploymentId,
        lines: saved.log.lines,
        loaded: saved.loaded,
        connection: saved.complete ? "ended" : failures > 0 ? "reconnecting" : subscribed ? "live" : "updating",
        error,
        stopped: gaveUp,
      });

    const clearTimer = () => {
      clearTimeout(timer);
      timer = undefined;
      dueAt = Infinity;
    };

    /** Plans the next fetch. Never postpones one that is already planned. */
    const schedule = (ms: number) => {
      const at = Date.now() + ms;
      if (stopped || busy || at >= dueAt) return;
      clearTimeout(timer);
      dueAt = at;
      timer = setTimeout(() => {
        clearTimer();
        // A hidden tab waits; `onVisible` catches up.
        if (document.visibilityState === "visible") void catchUp();
      }, ms);
    };

    const loadPages = async () => {
      for (;;) {
        const { data, error } = await api.GET("/deployments/{deploymentId}/logs", {
          params: { path: { deploymentId }, query: { after: saved.log.cursor, limit: PAGE_SIZE } },
          signal: abort.signal,
        });
        if (stopped) return;
        if (error) throw error;
        saved.log = addPage(saved.log, data);
        if (data.items.length < PAGE_SIZE) return;
        publish();
      }
    };

    /** Loads everything after the cursor. One run at a time; a call during a run repeats it. */
    const catchUp = async () => {
      if (stopped) return;
      if (busy) {
        again = true;
        return;
      }
      busy = true;
      clearTimer();
      let failure: { error: unknown } | undefined;
      try {
        do {
          again = false;
          await loadPages();
        } while (again && !stopped);
      } catch (error) {
        failure = { error };
      }
      busy = false;
      if (stopped) return;

      if (failure) {
        failures++;
        const permanent = isPermanent(failure.error);
        publish(failure.error, permanent);
        if (permanent) stop();
        else schedule(backoff(failures, 2_000, 30_000));
        return;
      }
      failures = 0;
      saved.loaded = true;
      if (running) {
        if (!subscribeStarted) {
          subscribeStarted = true;
          void subscribe();
        }
        schedule(subscribed && !hasGap(saved.log) ? POLL_SUBSCRIBED_MS : POLL_MS);
      } else if (lastLookDone) {
        saved.complete = true;
      } else {
        lastLookDone = true;
        schedule(LAST_LOOK_MS);
      }
      publish();
    };

    const flush = () => {
      flushTimer = undefined;
      saved.log = addLive(saved.log, pending);
      pending = [];
      // While fetching is failing, keep the backoff and the error on screen.
      if (failures > 0) {
        setView((v) => ({ ...v, lines: saved.log.lines }));
        return;
      }
      publish();
      if (hasGap(saved.log)) schedule(POLL_MS);
    };

    const setSubscribed = (value: boolean) => {
      if (subscribed === value) return;
      subscribed = value;
      if (failures > 0) return;
      publish();
      if (!value) schedule(POLL_MS);
    };

    const resubscribe = () => {
      closures++;
      clearTimeout(resubscribeTimer);
      resubscribeTimer = setTimeout(() => void subscribe(), backoff(closures, 5_000, 60_000));
    };

    // A build works without Realtime, so its failures only mean faster polling.
    const subscribe = async () => {
      try {
        const supabase = getSupabase();
        // The join must carry the user's token, or row level security hides every row.
        await supabase.realtime.setAuth();
        if (stopped) return;
        const current = supabase.channel(`build-logs:${deploymentId}:${++topicCount}`, {
          // SUBSCRIBED then means that rows really flow, so the catch-up after it closes the gap.
          config: { postgres_changes_options: { wait: true } },
        });
        channel = current;
        current
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "build_logs", filter: `deployment_id=eq.${deploymentId}` },
            (payload) => {
              if (stopped || channel !== current) return;
              const line = parseLiveRow(payload.new, deploymentId);
              if (!line) return;
              pending.push(line);
              flushTimer ??= setTimeout(flush, FLUSH_MS);
            },
          )
          .subscribe((status) => {
            if (stopped || channel !== current) return;
            if (status === "SUBSCRIBED") {
              closures = 0;
              setSubscribed(true);
              void catchUp();
              return;
            }
            setSubscribed(false);
            // The client rejoins by itself after errors and timeouts, but not after a close.
            if (status === "CLOSED") {
              channel = undefined;
              void supabase.removeChannel(current).catch(() => {});
              resubscribe();
            }
          });
      } catch {
        if (stopped) return;
        setSubscribed(false);
        resubscribe();
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible" && timer === undefined && !busy && !saved.complete) void catchUp();
    };

    function stop() {
      if (stopped) return;
      stopped = true;
      abort.abort();
      clearTimer();
      clearTimeout(flushTimer);
      clearTimeout(resubscribeTimer);
      document.removeEventListener("visibilitychange", onVisible);
      if (channel) void getSupabase().removeChannel(channel).catch(() => {});
      // Keep rows that arrived but were not rendered yet; the next run publishes them.
      if (pending.length > 0) saved.log = addLive(saved.log, pending);
    }

    document.addEventListener("visibilitychange", onVisible);
    void catchUp();
    return stop;
  }, [deploymentId, running, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...(view.id === deploymentId ? view : newView(deploymentId)), retry };
}
