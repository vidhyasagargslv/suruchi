import { LayoutGrid } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./shell.module.css";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface WorkspaceHeaderProps {
  breadcrumbs: readonly BreadcrumbItem[];
  workspaceName: string;
  workspaceLabel?: string;
  children?: ReactNode;
}

const syncStates = {
  idle: "Not connected",
  syncing: "Syncing",
  synced: "Up to date",
  error: "Sync unavailable",
} as const;

interface SyncStatusProps {
  state?: keyof typeof syncStates;
  label?: string;
  announce?: boolean;
}

export function SyncStatus({
  state = "idle",
  label = syncStates[state],
  announce = false,
}: SyncStatusProps) {
  return (
    <span
      className={styles.syncStatus}
      data-state={state}
      role={announce ? "status" : undefined}
    >
      {label}
    </span>
  );
}

export function WorkspaceHeader({
  breadcrumbs,
  workspaceName,
  workspaceLabel,
  children,
}: WorkspaceHeaderProps) {
  const initial = Array.from(workspaceName.trim())[0]?.toLocaleUpperCase();

  return (
    <header className={styles.workspaceHeader}>
      {breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          <LayoutGrid aria-hidden="true" size={16} strokeWidth={1.7} />
          <ol role="list">
            {breadcrumbs.map(({ label, href }, i) => {
              const current = i === breadcrumbs.length - 1;
              return (
                <li key={href ?? label}>
                  {i > 0 && <span aria-hidden="true" className={styles.separator}>/</span>}
                  {href && !current ? (
                    <Link href={href}>{label}</Link>
                  ) : (
                    <span aria-current={current ? "page" : undefined}>{label}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      )}
      <div className={styles.workspaceTools}>
        {children}
        <div className={styles.workspaceIdentity}>
          {initial && <span className={styles.initial} aria-hidden="true">{initial}</span>}
          <span>
            <strong>{workspaceName}</strong>
            {workspaceLabel && <small>{workspaceLabel}</small>}
          </span>
        </div>
      </div>
    </header>
  );
}
