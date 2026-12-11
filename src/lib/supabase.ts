"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getConfig } from "./config";

let client: SupabaseClient | undefined;

/** One browser Supabase client, created on first use. */
export function getSupabase(): SupabaseClient {
  const config = getConfig();
  client ??= createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true },
  });
  return client;
}
