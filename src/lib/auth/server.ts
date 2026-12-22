import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { AUTH_COOKIE_OPTIONS, getAuthConfig, uncachedFetch } from "./session-config";

export async function createAuthClient(config: NonNullable<ReturnType<typeof getAuthConfig>>, writable = false) {
  const jar = await cookies();
  return createServerClient(config.url, config.publishableKey, {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    global: { fetch: uncachedFetch },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        try { for (const { name, value, options } of values) jar.set(name, value, options); }
        catch (error) { if (writable) throw error; /* Proxy handles refresh for Server Components. */ }
      },
    },
  });
}

export async function clearLocalAuthCookies() {
  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    if (/^suruchi-auth(?:\.\d+|-code-verifier(?:\.\d+)?)?$/.test(name)) {
      jar.set(name, "", { path: AUTH_COOKIE_OPTIONS.path, sameSite: AUTH_COOKIE_OPTIONS.sameSite,
        httpOnly: AUTH_COOKIE_OPTIONS.httpOnly, secure: AUTH_COOKIE_OPTIONS.secure, maxAge: 0 });
    }
  }
}
