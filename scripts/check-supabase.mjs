import { createClient } from "@supabase/supabase-js";
import { readSupabaseConfig } from "../src/lib/supabase/config.ts";

try {
  const { url, publishableKey } = readSupabaseConfig(process.env);
  createClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });

  // This public endpoint verifies the project URL and key without reading table rows.
  // PostgREST OpenAPI metadata can require a secret key; do not use one here.
  const response = await fetch(new URL("/auth/v1/settings", url), {
    headers: { apikey: publishableKey },
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  await response.body?.cancel();
  if (!response.ok) throw new Error(`Supabase project API returned HTTP ${response.status}.`);
  console.log(`Supabase project API reachable at ${new URL(url).hostname} (HTTP ${response.status}; no rows queried).`);
} catch (error) {
  const reason = error instanceof Error ? error.message : "Unknown error.";
  console.error(`Supabase connection check failed: ${reason}`);
  process.exitCode = 1;
}
