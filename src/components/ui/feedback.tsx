import type { ReactNode } from "react";
import { CalendarDays, FileSearch, Inbox, ChartNoAxesColumn } from "lucide-react";

const emptyIcons = { period: CalendarDays, search: FileSearch, inbox: Inbox, chart: ChartNoAxesColumn };

export function EmptyState({
  title,
  children,
  action,
  icon = "inbox",
  as: Tag = "div",
}: {
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  icon?: keyof typeof emptyIcons;
  as?: "p" | "div";
}) {
  const EmptyIcon = emptyIcons[icon];
  return (
    <Tag className="empty">
      <span className="empty-icon"><EmptyIcon aria-hidden strokeWidth={1.65} /></span>
      <span role="status">
        <strong>{title ?? children}</strong>
        {title && children && <span className="empty-description">{children}</span>}
      </span>
      {action}
    </Tag>
  );
}

export function Notice({
  children,
  tone = "normal",
}: {
  children: ReactNode;
  tone?: "normal" | "alert" | "error";
}) {
  return (
    <p className={tone === "error" ? "notice red" : "notice"} role={tone === "normal" ? undefined : "alert"}>
      {children}
    </p>
  );
}

export function StatusBadge({ tone, children }: { tone: "positive" | "negative"; children: ReactNode }) {
  return <span className={tone === "positive" ? "pill ok" : "pill"}>{children}</span>;
}
