import { ledgerMode } from "../ledger-mode.ts";
import { Amount } from "@/components/ui/amount";
import { StatusBadge } from "@/components/ui/feedback";
import { money } from "../format";

export function OverdueStatus({
  value, unknown=false,
  currency,
  variant = "summary",
}: {
  value: string; unknown?:boolean;
  currency: string;
  variant?: "summary" | "badge" | "detail";
}) {
  const overdue = Boolean(Number(value));
  if (ledgerMode && !overdue) return <small className="mut">{unknown ? "Unclassified" : "—"}</small>;
  const current = variant === "detail" ? "No overdue bills" : "Current";
  const label = overdue ? <Amount>{money(value, currency)}</Amount> : current;
  if (variant === "badge") {
    return <StatusBadge tone={overdue ? "negative" : "positive"}>{label}</StatusBadge>;
  }
  return (
    <small className={overdue ? "red" : "green"}>
      {label}
      {overdue && (ledgerMode ? " est. overdue" : " overdue")}
    </small>
  );
}
