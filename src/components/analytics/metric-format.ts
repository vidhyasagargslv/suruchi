export type MetricNumberFormat = "count" | "inr" | "decimal" | "percent";

const formats: Record<MetricNumberFormat, Intl.NumberFormat> = {
  count: new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0, signDisplay: "negative" }),
  inr: new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2, signDisplay: "negative",
  }),
  decimal: new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2, signDisplay: "negative" }),
  percent: new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1, signDisplay: "negative" }),
};

export function formatMetricNumber(value: number, format: MetricNumberFormat) {
  return Number.isFinite(value) ? formats[format].format(value) : "—";
}

export interface CountSnapshot {
  value: number;
  start: number;
  format: MetricNumberFormat;
  reducedMotion: boolean;
}

export function getCountSnapshot(
  previous: CountSnapshot | null,
  value: number,
  format: MetricNumberFormat,
  reducedMotion: boolean,
  displayedValue: number | null = null,
): CountSnapshot {
  if (previous && Object.is(previous.value, value)) {
    // React can replay effect setup in development. A format/preference change
    // is not a new measurement and should never restart the count.
    if (previous.format === format && previous.reducedMotion === reducedMotion) return previous;
    return { value, format, reducedMotion, start: value };
  }
  const fromPrevious = displayedValue !== null && Number.isFinite(displayedValue)
    ? displayedValue
    : previous?.value ?? 0;
  return { value, format, reducedMotion, start: previous && Number.isFinite(fromPrevious) ? fromPrevious : 0 };
}
