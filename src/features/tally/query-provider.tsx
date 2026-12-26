"use client";

import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext, useState, type ReactNode } from "react";
import { reportFreshMs, reportRefreshMs, reportRetentionMs, screenActive, watchScreenFocus } from "./report-cache";
import { ReportRequestError } from "./read-report";

// React Query normally checks visibility only. Also pause in an unfocused window.
if (typeof window !== "undefined") focusManager.setEventListener(watchScreenFocus);

const WorkspaceContext = createContext<string | null>(null);

export function TallyQueryProvider({ scope, children }: { scope: string; children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: reportFreshMs,
            gcTime: typeof window === "undefined" ? Infinity : reportRetentionMs,
            refetchOnMount: true,
            refetchOnWindowFocus: true,
            refetchOnReconnect: screenActive,
            refetchInterval: reportRefreshMs,
            refetchIntervalInBackground: false,
            retry: (attempt, error) =>
              attempt < 1 && (!(error instanceof ReportRequestError) || error.status >= 500),
          },
        },
      }),
  );
  return (
    <WorkspaceContext.Provider value={scope}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </WorkspaceContext.Provider>
  );
}

export function useWorkspaceScope() {
  return useContext(WorkspaceContext);
}
