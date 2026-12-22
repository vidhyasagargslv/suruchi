const locale = "en-IN";
const wholeFormatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});
const captureFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC", timeZoneName: "short",
});

const decimalPattern = /^(-?)(\d+)(?:\.(\d+))?$/u;

/** Keep every stored decimal digit and never convert a financial value to Number. */
export function outstandingAmount(value: string, currency: string): string {
  const match = decimalPattern.exec(value);
  if (!match) return "—";
  const [, sign, whole, fraction] = match;
  const digits = wholeFormatter.format(BigInt(whole));
  const currencyCode = /^[A-Z]{3}$/u.test(currency) ? currency : "";
  const amount = `${sign}${digits}${fraction ? `.${fraction}` : ""}`;
  return currencyCode === "INR" ? `${sign}₹${amount.slice(sign.length)}` : [currencyCode, amount].filter(Boolean).join(" ");
}

export function businessDate(value: string | null | undefined): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return "Not available";
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
    ? dateFormatter.format(date)
    : "Not available";
}

export function reportTimestamp(value: string | null | undefined): string {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? captureFormatter.format(date) : "Not available";
}

export function dueLabel(dueDate: string | null, asOnDate: string, daysPastDue: number | null): string {
  if (dueDate == null) return "Due date unknown";
  if (daysPastDue != null && daysPastDue > 0) return `${daysPastDue} day${daysPastDue === 1 ? "" : "s"} overdue`;
  if (dueDate === asOnDate) return "Due today";
  if (dueDate < asOnDate) return "Overdue";
  return "Not yet due";
}

export type CsvCell = { text: string } | { decimal: string };

function csvCell(cell: CsvCell): string {
  if ("decimal" in cell) return decimalPattern.test(cell.decimal) ? cell.decimal : "";
  // Quoting is insufficient: spreadsheets may still evaluate formulas in quoted cells.
  const value = /^[\t\r\n]|^[\p{White_Space}\p{Cf}]*[=+\-@＝＋－＠]/u.test(cell.text)
    ? `'${cell.text}`
    : cell.text;
  return `"${value.replaceAll('"', '""')}"`;
}

export function csvText(rows: readonly (readonly CsvCell[])[]): string {
  return `\ufeff${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
