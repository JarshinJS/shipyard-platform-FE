import { Suspense } from "react";
import { RequireAuth } from "@/components/auth";
import { Shell } from "@/components/shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="center-screen"><span className="spinner" /></div>}>
      <RequireAuth>
        <Shell>{children}</Shell>
      </RequireAuth>
    </Suspense>
  );
}
