import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { signOut } from "@/lib/auth/actions";
import { getReportingAccess } from "@/lib/auth/reporting-access";
import { MotionProvider } from "@/components/motion/motion-provider";
import { DashboardShell } from "@/features/tally/dashboard-shell";
import { TallyQueryProvider } from "@/features/tally/query-provider";
import styles from "@/features/tally/dashboard.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const auth = await getReportingAccess();
  if (auth.status === "unauthorized") redirect("/sign-in");
  if (auth.status !== "ok") {
    return (
      <main className={styles.access}>
        <h1>{auth.status === "forbidden" ? "Reporting access denied" : "Reporting unavailable"}</h1>
        <p>{auth.status === "unconfigured" ? "An administrator needs to configure the reporting workspace."
          : auth.status === "forbidden" ? "This account is not assigned to the reporting workspace."
          : "Sign-in verification is temporarily unavailable. Try again shortly."}</p>
        <Link href="/">Suruchi home</Link>
        {auth.status === "forbidden" && <form action={signOut}><button type="submit">Sign out</button></form>}
      </main>
    );
  }
  const scope = [auth.scope.userId, auth.scope.tenantId, auth.scope.companyId].join(":");
  return (
    <TallyQueryProvider key={scope} scope={scope}>
      <MotionProvider><DashboardShell>{children}</DashboardShell></MotionProvider>
    </TallyQueryProvider>
  );
}
