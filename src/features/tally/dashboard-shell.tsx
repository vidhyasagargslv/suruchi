"use client";
import { Moon, Sun, RefreshCw, LogOut, UserPlus } from "lucide-react";
import { switchColorScheme } from "@/components/theme/theme-transition";
import { nextColorScheme, subscribeToColorScheme } from "@/components/theme/theme-store";
import * as m from "motion/react-m";
import { useReducedMotion } from "motion/react";
import { navigateReport } from "./report-navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { reports, type Screen } from "./reports";
import { parsePeriod } from "./filters";
import { usePathname, useSearchParams } from "next/navigation";
import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { signOut } from "@/lib/auth/actions";
import { useSidebarCounts } from "./query-provider";
import { Brand } from "@/components/brand";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { GoldenCountryside } from "./components/golden-countryside";
import "./suruchi.css";

const CreateUserModal = dynamic(() =>
  import("./components/create-user-modal").then((module) => module.CreateUserModal),
);

function Account({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const client = useQueryClient();
  const nextMode = useSyncExternalStore(subscribeToColorScheme, nextColorScheme, () => "dark" as const);
  return (
    <div
      className="account"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button ref={trigger} className="owner" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Avatar name={username} />
        <b title={username}>{username}</b>
      </button>
      {open && (
        <div className="account-menu">
          <button
            type="button"
            onClick={(event) => {
              switchColorScheme(nextMode, event.currentTarget);
              setOpen(false);
              trigger.current?.focus();
            }}
          >
            {nextMode === "light" ? <Sun aria-hidden /> : <Moon aria-hidden />}
            {nextMode === "light" ? "Light mode" : "Dark mode"}
          </button>
          <button
            onClick={() => {
              setOpen(false);
              void client.invalidateQueries({ queryKey: ["suruchi-tally"] });
            }}
          >
            <RefreshCw aria-hidden /> Refresh reports
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => {
              setOpen(false);
              trigger.current?.focus();
              setCreating(true);
            }}
          >
            <UserPlus aria-hidden /> Create user
          </button>
          <form
            action={async () => {
              await client.cancelQueries();
              client.clear();
              await signOut();
            }}
          >
            <button className="sign-out" type="submit">
              <LogOut aria-hidden /> Sign out
            </button>
          </form>
        </div>
      )}
      {creating && <CreateUserModal onClose={() => setCreating(false)} />}
    </div>
  );
}

function Navigation({ path }: { path: string }) {
  const reduce = useReducedMotion();
  const params = useSearchParams();
  const { period } = parsePeriod({ period: params.get("period") });
  const counts = useSidebarCounts(path === "/dashboard");
  function link(kind: Screen) {
    const { title, icon } = reports[kind];
    const slug = kind === "overview" ? "" : kind;
    const href = slug ? "/dashboard/" + slug : "/dashboard";
    const target = period === 30 ? href : href + "?period=" + period;
    const count = slug === "receivables" || slug === "payables" ? counts?.[slug] : null;
    return (
      <Link
        href={target}
        prefetch={false}
        onNavigate={(event) => {
          // Use full Next navigation if the initial server render is still pending or failed.
          if (!document.querySelector("[data-report-screen]")) return;
          event.preventDefault();
          navigateReport(target);
        }}
        aria-current={path === href ? "page" : undefined}
        className={(!slug ? "homeLink " : "") + (path === href ? "active" : "")}
      >
        {path === href && (
          <m.i
            aria-hidden
            className="nav-highlight"
            layoutId="report-navigation"
            initial={false}
            transition={
              reduce ? { duration: 0 } : { type: "spring", stiffness: 430, damping: 37, mass: 0.85 }
            }
          />
        )}
        <Icon name={icon} />
        {title}
        {count != null && <span>{count}</span>}
      </Link>
    );
  }
  return (
    <aside className="report-rail">
      <Brand />
      <nav aria-label="Reports">
        {link("overview")}
        <small>Outstanding</small>
        {link("receivables")}
        {link("payables")}
        <small>Intelligence</small>
        {link("sales")}
        {link("purchases")}
      </nav>
      <GoldenCountryside />
    </aside>
  );
}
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
              : /receivables|payables/.test(path)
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
