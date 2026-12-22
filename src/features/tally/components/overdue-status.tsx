import { StatusBadge } from "@/components/ui/feedback";
import { money } from "../format";

export function OverdueStatus({
  value,
  currency,
  variant = "summary",
}: {
  value: string;
  currency: string;
  variant?: "summary" | "badge" | "detail";
}) {
  const overdue = Boolean(Number(value));
  const current = variant === "detail" ? "No overdue bills" : "Current";
  const label = overdue ? money(value, currency) : current;
  if (variant === "badge") {
    return <StatusBadge tone={overdue ? "negative" : "positive"}>{label}</StatusBadge>;
  }
  return (
    <small className={overdue ? "red" : "green"}>
      {label}
      {overdue && " overdue"}
    </small>
  );
}
