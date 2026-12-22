import type { ReactNode } from "react";
import styles from "./ui.module.css";

export function EmptyState({
  title,
  description,
  action,
}: Readonly<{ title: string; description?: ReactNode; action?: ReactNode }>) {
  return (
    <div className={styles.emptyState}>
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}
