import { redirect } from "next/navigation";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { signOut } from "@/lib/auth/actions";
import { getReportingSession } from "@/lib/auth/reporting-access";
import { MotionProvider } from "@/components/motion/motion-provider";
import { DashboardShell } from "@/features/tally/dashboard-shell";
import { TallyQueryProvider } from "@/features/tally/query-provider";
import styles from "@/features/tally/dashboard.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const auth = await getReportingSession();
  if (auth.status === "unauthorized") redirect("/sign-in");
  if (auth.status !== "ok") {
    return (
      <main className={styles.access}>
        <h1>Reporting unavailable</h1>
        <p>
          {auth.status === "unconfigured"
            ? "An administrator needs to configure the reporting workspace."
            : "Sign-in verification is temporarily unavailable. Try again shortly."}
        </p>
        {auth.status === "unavailable" && (
          <form action="/dashboard" method="get">
            <button type="submit">Try again</button>
          </form>
        )}
        <form action={signOut}>
          <button type="submit">Sign out</button>
        </form>
      </main>
    );
  }
  const scope = auth.userId;
  return (
    <TallyQueryProvider key={scope} scope={scope}>
      <MotionProvider>
        <DashboardShell username={auth.username}>{children}</DashboardShell>
      </MotionProvider>
    </TallyQueryProvider>
  );
}
