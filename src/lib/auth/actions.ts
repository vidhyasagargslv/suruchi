"use server";

import { redirect } from "next/navigation";
import { getWorkspaceConfig } from "./reporting-access";
import { clearLocalAuthCookies, createAuthClient } from "./server";
import { getAuthConfig } from "./session-config";
import { normalizeUuid } from "./scope";

export async function signIn(_: { error: string | null }, form: FormData): Promise<{ error: string | null }> {
  const emailValue = form.get("email");
  const password = form.get("password");
  const email = typeof emailValue === "string" ? emailValue.trim() : "";
  if (!email || email.length > 254 || !email.includes("@") || typeof password !== "string" || !password || password.length > 1024) {
    return { error: "Enter your email and password." };
  }
  const config = getAuthConfig();
  const workspace = getWorkspaceConfig();
  if (!config || !workspace) return { error: "Dashboard access is not configured. Contact your workspace administrator." };
  try {
    const client = await createAuthClient(config, true);
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
      const unavailable = error.name === "AuthRetryableFetchError" || (error.status ?? 0) >= 500;
      return {
        error: unavailable ? "Sign-in is temporarily unavailable. Try again."
          : error.status === 429 ? "Too many attempts. Try again shortly." : "Unable to sign in with those credentials.",
      };
    }
    const userId = normalizeUuid(data.user?.id);
    if (!data.session || !userId || !workspace.allowedUserIds.has(userId)) {
      try { await client.auth.signOut({ scope: "local" }); } finally { await clearLocalAuthCookies(); }
      return { error: "Unable to sign in with those credentials." };
    }
  } catch {
    await clearLocalAuthCookies().catch(() => undefined);
    return { error: "Sign-in is temporarily unavailable. Try again." };
  }
  redirect("/dashboard");
}

export async function signOut(): Promise<never> {
  const config = getAuthConfig();
  if (config) {
    try { await (await createAuthClient(config, true)).auth.signOut({ scope: "local" }); }
    catch { /* Still clear this browser's session if Supabase is unreachable. */ }
  }
  await clearLocalAuthCookies();
  redirect("/sign-in");
}
