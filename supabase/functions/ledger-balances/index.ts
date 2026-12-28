import { receiveLedger } from "./handler.ts";

Deno.serve((request) => receiveLedger(request, {
  TALLY_SYSTEM_TOKEN: Deno.env.get("TALLY_SYSTEM_TOKEN"),
  SUPABASE_URL: Deno.env.get("SUPABASE_URL"),
  SUPABASE_SECRET_KEYS: Deno.env.get("SUPABASE_SECRET_KEYS"),
  SUPABASE_SERVICE_ROLE_KEY: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
}));
