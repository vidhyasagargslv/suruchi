import "server-only";
import { createClient } from "@supabase/supabase-js";
import { readSupabaseConfig } from "./config";

/**
 * Starts as the public role only. Do not use it for private Tally reporting.
 * Add request-scoped Auth and tenant-specific RLS before wiring private data.
 */
export function createSupabaseServerClient() {
  const { url, publishableKey } = readSupabaseConfig(process.env);
  return createClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
