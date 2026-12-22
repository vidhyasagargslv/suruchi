export function Stat({
  label,
  value,
  note,
  tone = "",
}: {
  label: string;
  value: string | number;
  note: string;
  tone?: string;
}) {
  return (
    <div className="stat">
      {label}
      <b>{value}</b>
      <small className={tone}>{note}</small>
    </div>
  );
}
