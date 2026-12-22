import { Icon } from "@/components/ui/icon";
import { shortDate } from "../format";
import { businessDate } from "../outstanding/format";

export function AsOfBadge({ date, compact = false }: { date: string | null | undefined; compact?: boolean }) {
  if (date === undefined) return <span className="skeleton-block date-placeholder" aria-hidden />;
  return (
    <span className="as-of">
      <Icon name="date" />
      {date ? (
        <time dateTime={date}>As of {compact ? shortDate(date) : businessDate(date)}</time>
      ) : (
        "Date unavailable"
      )}
    </span>
  );
}
