"use client";

import type { Session } from "@supabase/supabase-js";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getSupabase } from "@/lib/supabase";

type AuthState = { session: Session | null; ready: boolean };
const AuthContext = createContext<AuthState>({ session: null, ready: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, ready: false });
  const [setupError, setSetupError] = useState<string | null>(null);

  useEffect(() => {
    let supabase: ReturnType<typeof getSupabase>;
    try {
      supabase = getSupabase();
    } catch (e) {
      // Missing env config: show how to fix it instead of a blank page.
      queueMicrotask(() => setSetupError(e instanceof Error ? e.message : String(e)));
      return;
    }
    void supabase.auth.getSession().then(
      ({ data }) => setState({ session: data.session, ready: true }),
      () => setState({ session: null, ready: true }),
    );
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setState({ session, ready: true }));
    return () => data.subscription.unsubscribe();
  }, []);

  if (setupError) {
    return (
      <div className="center-screen">
        <div className="banner banner-error" role="alert">
          <span>{setupError}</span>
        </div>
      </div>
    );
  }
  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** Renders children only for a signed-in user; sends everyone else to /login. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Keeps the query too, e.g. what GitHub appends when it sends someone back.
    if (ready && !session) router.replace(`/login?next=${encodeURIComponent(pathname + window.location.search)}`);
  }, [ready, session, router, pathname]);

  if (!ready || !session) {
    return (
      <div className="center-screen">
        <span className="spinner" aria-label="Loading" />
      </div>
    );
  }
  return <>{children}</>;
}

export async function signOut() {
  const { auth } = getSupabase();
  const { error } = await auth.signOut();
  // Revoking on the server failed (offline, say): still forget the session on this device.
  if (error) await auth.signOut({ scope: "local" });
}
