import type { ReactNode } from "react";
import styles from "./ui.module.css";

export type StatusTone = "neutral" | "positive" | "warning" | "negative";

export function StatusBadge({
  tone = "neutral",
  children,
}: Readonly<{ tone?: StatusTone; children: ReactNode }>) {
  return <span className={styles.badge} data-tone={tone}>{children}</span>;
}
