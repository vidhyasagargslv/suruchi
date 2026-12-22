// Keep upstream SQL/PostgREST details out of browser responses and logs.
export function reportRpcStatus(code: string, status: number): 400 | 401 | 403 | 503 {
  if (status === 401 && code !== "42501") return 401;
  if (code === "42501" || code === "PT403") return 403;
  if (code === "22023") return 400;
  return 503;
}
