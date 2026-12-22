import "server-only";
import { readSupabaseConfig } from "@/lib/supabase/config";

export const AUTH_COOKIE_NAME = "suruchi-auth";
export const AUTH_COOKIE_OPTIONS = {
  name: AUTH_COOKIE_NAME, path: "/", sameSite: "lax" as const,
  httpOnly: true, secure: process.env.NODE_ENV === "production",
};
export function getAuthConfig() {
  try { return readSupabaseConfig(process.env); } catch { return null; }
}
export const uncachedFetch: typeof fetch = (input, init) => fetch(input, { ...init, cache: "no-store" });
