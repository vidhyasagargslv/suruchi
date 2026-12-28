"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { Account } from "./components/account-menu";
import { Navigation } from "./components/navigation";
import "./suruchi.css";

export function DashboardShell({ children, username }: { children: ReactNode; username: string }) {
  const path = usePathname();
  return (
    <div className="suruchi">
      <a className="skip" href="#report-content">
        Skip to report
      </a>
      <Navigation path={path} />
      <main id="report-content">
        <header>
          <div className="flex">
            <Icon name="grid" />
            Tally reports <span className="mut">/</span>
            {path === "/dashboard"
              ? "Overview"
              : /customer-ledger|supplier-ledger/.test(path) ? "Ledgers" : /receivables|payables/.test(path)
                ? "Outstanding"
                : "Intelligence"}
          </div>
          <Account key={path} username={username} />
        </header>
        {children}
      </main>
    </div>
  );
}
