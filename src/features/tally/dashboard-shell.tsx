"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { createStore, useStore } from "zustand";
import { Button } from "@/components/ui/button";
import { GheePour, Sidebar, type NavigationGroup, WorkspaceHeader } from "@/components/shell";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { signOut } from "@/lib/auth/actions";
import styles from "./dashboard.module.css";

const routes = [
  { label: "Overview", href: "/dashboard", icon: "overview" },
  { label: "Receivables", href: "/dashboard/receivables", icon: "receivables" },
  { label: "Payables", href: "/dashboard/payables", icon: "payables" },
  { label: "Sales", href: "/dashboard/sales", icon: "sales" },
  { label: "Purchases", href: "/dashboard/purchases", icon: "purchases" },
] as const;

function createDashboardUi() {
  return createStore<{ menuOpen: boolean; toggle: () => void; close: () => void }>()((set) => ({
    menuOpen: false,
    toggle: () => set((state) => ({ menuOpen: !state.menuOpen })),
    close: () => set({ menuOpen: false }),
  }));
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const [ui] = useState(createDashboardUi);
  const menuOpen = useStore(ui, (state) => state.menuOpen);
  const toggle = useStore(ui, (state) => state.toggle);
  const close = useStore(ui, (state) => state.close);
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const items = routes.map((item) => ({ ...item, current: item.href === pathname }));
  const groups: NavigationGroup[] = [{ items: items.slice(0, 1) }, { label: "Outstanding", items: items.slice(1, 3) }, { label: "Invoices", items: items.slice(3) }];
  const label = items.find((item) => item.current)?.label ?? "Reporting";
  return (
    <div className={styles.shell}>
      <a className={styles.skip} href="#report-content">Skip to report</a>
      <div className={styles.mobileMenu}>
        <Button aria-expanded={menuOpen} aria-controls="report-nav" onClick={toggle}>
          <Menu aria-hidden="true" size={18} /> Reports
        </Button>
      </div>
      <div id="report-nav" className={styles.navigation} data-open={menuOpen}
        onClick={(event) => { if (event.target instanceof Element && event.target.closest("a")) close(); }}>
        <Sidebar groups={groups} homeHref="/dashboard" footer={<GheePour />} />
      </div>
      <div className={styles.workspace}>
        <WorkspaceHeader breadcrumbs={[{ label: "Tally reports", href: "/dashboard" }, { label }]} workspaceName="Suruchi" workspaceLabel="Owner workspace">
          <ThemeToggle />
          <form action={async () => {
            await queryClient.cancelQueries();
            queryClient.clear();
            await signOut();
          }}><Button type="submit" variant="ghost" size="small">Sign out</Button></form>
        </WorkspaceHeader>
        <main id="report-content" className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
