import type { ReactNode } from "react";

export function EmptyState({ children, as: Tag = "p" }: { children: ReactNode; as?: "p" | "div" }) {
  return <Tag className="empty">{children}</Tag>;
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
