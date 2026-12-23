import { Amount } from "@/components/ui/amount";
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
  const label = overdue ? <Amount>{money(value, currency)}</Amount> : current;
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
