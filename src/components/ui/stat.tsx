import { Amount } from "./amount";

export function Stat({
  label,
  value,
  format,
  note,
  tone = "",
}: {
  label: string;
  value: string | number;
  format?: "money" | "number";
  note: string;
  tone?: string;
}) {
  return (
    <div className="stat">
      {label}
      {format === "money" ? <Amount fit as="b">{String(value)}</Amount> : <b>{value}</b>}
      <small className={tone}>{note}</small>
    </div>
  );
}
