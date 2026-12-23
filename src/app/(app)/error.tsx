"use client";

import Link from "next/link";
import { EmptyState } from "@/components/ui";

export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div role="alert">
      <EmptyState
        title="This page hit a problem"
        action={
          <div className="sys-actions">
            <button type="button" className="btn btn-primary" onClick={() => retry()}>
              Try again
            </button>
            <Link href="/" className="btn">
              Back to projects
            </Link>
          </div>
        }
      >
        Something went wrong while showing it. Trying again often fixes it.
      </EmptyState>
    </div>
  );
}
