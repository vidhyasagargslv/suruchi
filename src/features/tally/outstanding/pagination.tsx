import { Button } from "@/components/ui/button";
import styles from "./outstanding.module.css";

export function ReportPagination({
  page, pageSize, total, onChange, label,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (next: number) => void;
  label: string;
}) {
  const last = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  if (last === 1 && page <= 1) return null;

  return (
    <nav className={styles.pagination} aria-label={label}>
      <p role="status" className={styles.caption}>{page > last ? `Page ${page} is unavailable; ${last} page${last === 1 ? "" : "s"} found.` : `Page ${page} of ${last}`}</p>
      <div className={styles.pageButtons}>
        <Button size="small" disabled={page <= 1} onClick={() => onChange(Math.min(page - 1, last))}>Previous</Button>
        <Button size="small" disabled={page >= last} onClick={() => onChange(page + 1)}>Next</Button>
      </div>
    </nav>
  );
}
