import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, AUTH_COOKIE_OPTIONS, getAuthConfig, uncachedFetch } from "@/lib/auth/session-config";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const auth = getAuthConfig();
  const hasCookie = request.cookies.getAll().some(({ name }) => name === AUTH_COOKIE_NAME || name.startsWith(AUTH_COOKIE_NAME + "."));
  if (auth && hasCookie && (request.nextUrl.pathname !== "/sign-in" || request.method === "GET")) {
    const client = createServerClient(auth.url, auth.publishableKey, {
      cookieOptions: AUTH_COOKIE_OPTIONS,
      global: { fetch: uncachedFetch },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values) {
          for (const { name, value } of values) request.cookies.set(name, value);
          const previousCookies = response.cookies.getAll();
          response = NextResponse.next({ request });
          for (const cookie of previousCookies) response.cookies.set(cookie);
          for (const { name, value, options } of values) response.cookies.set(name, value, options);
        },
      },
    });
    try { await client.auth.getClaims(); }
    catch { /* Protected routes verify authoritative access separately. */ }
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/dashboard/:path*", "/api/dashboard/:path*", "/sign-in"] };
