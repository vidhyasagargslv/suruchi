"use client";

import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { createContext, useContext, useState, type ReactNode } from "react";
import type { ReportData, ReportKind } from "./contracts";

const WorkspaceContext = createContext<string | null>(null);

export class ReportRequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = "ReportRequestError";
  }
}

export function TallyQueryProvider({ scope, children }: { scope: string; children: ReactNode }) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: { queries: {
      staleTime: 0,
      gcTime: 5 * 60 * 1000,
      refetchOnMount: true,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      refetchInterval: 60_000,
      refetchIntervalInBackground: false,
      retry: (attempt, error) => attempt < 1 && (!(error instanceof ReportRequestError) || error.status >= 500),
    } },
  }));
  return <WorkspaceContext.Provider value={scope}><QueryClientProvider client={client}>{children}</QueryClientProvider></WorkspaceContext.Provider>;
}

export function useTallyReport<K extends ReportKind>(
  report: K,
  parameters: object,
  enabled = true,
) {
  const scope = useContext(WorkspaceContext);
  return useQuery({
    queryKey: ["suruchi-tally", scope, report, parameters],
    enabled: enabled && scope !== null,
    // Individual invoice details refresh on focus/reconnect, not on a timer.
    ...(report === "invoice" ? { refetchInterval: false } : {}),
    queryFn: async ({ signal }): Promise<ReportData[K]> => {
      const res = await fetch(`/api/dashboard/${report}`, {
        method: "POST", cache: "no-store", credentials: "same-origin", signal,
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(parameters),
      });
      const body: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const message = body && typeof body === "object" && "error" in body && typeof body.error === "string"
          ? body.error : "Could not load this report.";
        throw new ReportRequestError(res.status, message);
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) throw new ReportRequestError(502, "Invalid report response.");
      return body as ReportData[K];
    },
  });
}
