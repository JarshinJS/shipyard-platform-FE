"use client";

import { createContext, useContext, type ReactNode } from "react";
import { api, type WorkerStatus } from "@/lib/api/client";
import { timeAgo } from "@/lib/format";
import { usePoll } from "@/lib/use-poll";

/** Undefined until the first answer. */
const WorkerStatusContext = createContext<WorkerStatus | undefined>(undefined);
const WorkerRefreshContext = createContext<() => Promise<unknown>>(async () => undefined);

/** Polls once for the whole app, however many screens show it. */
export function WorkerStatusProvider({ children }: { children: ReactNode }) {
  const { data, reload } = usePoll(
    async () => {
      const { data, error } = await api.GET("/workers/status");
      if (error) throw error;
      return data;
    },
    { intervalMs: 20_000, shouldPoll: () => true },
  );
  return (
    <WorkerRefreshContext value={reload}>
      <WorkerStatusContext value={data}>{children}</WorkerStatusContext>
    </WorkerRefreshContext>
  );
}

export const useWorkerStatus = () => useContext(WorkerStatusContext);
/** Asks again now instead of waiting for the next poll. */
export const useWorkerRefresh = () => useContext(WorkerRefreshContext);

/** Explains why builds wait. Renders nothing while a worker is online or the status is unknown. */
export function WorkerOfflineNotice() {
  const status = useWorkerStatus();
  if (!status || status.online) return null;
  return (
    <div className="banner banner-warn" role="status">
      <span>
        <strong>No build worker is online.</strong> Deployments stay queued until one starts.
        {status.lastSeenAt && <> Last seen {timeAgo(status.lastSeenAt)}.</>}
      </span>
    </div>
  );
}
