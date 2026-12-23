"use server";

import { createClient } from "@supabase/supabase-js";
import { getReportingSession } from "./reporting-access";
import { getAuthConfig } from "./session-config";
import { provisionUser, type CreateUserResult } from "./user-provisioning";

export async function createUser(form: FormData): Promise<CreateUserResult> {
  // All authenticated dashboard users may provision accounts under the current policy.
  const session = await getReportingSession();
  if (session.status !== "ok") {
    return { status: "error", message: "Sign in again to create a user." };
  }
  const config = getAuthConfig();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!config || !key || key === config.publishableKey || key.startsWith("sb_publishable_")) {
    return { status: "error", message: "User creation is not configured. Contact the administrator." };
  }

  // Keep the privileged client separate from the signed-in user's cookie session.
  return provisionUser(form, ({ email, password }) => {
    const admin = createClient(config.url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(15_000) }) },
    });
    return admin.auth.admin.createUser({ email, password, email_confirm: true });
  });
}
