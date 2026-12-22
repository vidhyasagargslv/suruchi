export type ChartTone = "gold" | "slate" | "green" | "blue" | "terracotta" | "violet" | "sage" | "neutral" | "accent" | "positive" | "negative" | "warning";

const palette: Record<ChartTone, string> = {
  gold: "var(--chart-1, #eca121)",
  slate: "var(--chart-2, #53675e)",
  green: "var(--positive, #367e69)",
  blue: "var(--chart-3, #7995ba)",
  terracotta: "var(--chart-4, #c77856)",
  violet: "var(--chart-5, #a49ac6)",
  sage: "var(--chart-6, #a9b59a)",
  neutral: "var(--muted, #a5a59b)",
  accent: "var(--accent, #eca121)",
  positive: "var(--positive, #24765a)",
  negative: "var(--negative, #bb492f)",
  warning: "var(--warning, #8b5a0a)",
};
const defaults: readonly ChartTone[] = ["gold", "slate", "blue", "terracotta", "violet", "sage"];
const numberFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const percentageFormat = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1 });

export const formatNumber = (value: number) => numberFormat.format(value);
export const formatPercentage = (value: number) => percentageFormat.format(value);
export const chartColor = (index: number, tone?: ChartTone) => palette[tone ?? defaults[index % defaults.length]];

export interface CommonSeries {
  id: string;
  label: string;
  tone?: ChartTone;
}

export interface ChartPoint {
  id: string;
  label: string;
  values: Readonly<Record<string, number>>;
  /** Optional exact labels when visual geometry uses approximate numbers. */
  displayValues?: Readonly<Record<string, string>>;
}

export interface RenderedSeries {
  id: string;
  label: string;
  color: string;
}

export interface RenderedBar {
  id: string;
  display: string;
  height: number;
  negative: boolean;
}

export interface RenderedPoint {
  id: string;
  label: string;
  bars: readonly RenderedBar[];
}

export function barGeometry(value: number, low: number, high: number): number {
  // Normalize first so signed ranges do not overflow when computing their span.
  const scale = Math.max(Math.abs(low), Math.abs(high), 1);
  const span = high / scale - low / scale;
  return span > 0 ? (Math.abs(value) / scale / span) * 100 : 0;
}

export function finiteValue(value: number | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function getBarValues(points: readonly ChartPoint[], series: readonly CommonSeries[]) {
  let low = 0;
  let high = 0;
  let hasData = false;
  const values = points.map((point) => series.map(({ id }) => {
    const value = finiteValue(point.values[id]);
    if (value !== null) {
      low = Math.min(low, value);
      high = Math.max(high, value);
      hasData = true;
    }
    return value;
  }));
  return { low, high, hasData, values };
}

export function getDonutFill(segments: readonly { share: number; color: string }[]) {
  let cursor = 0;
  const stops: string[] = [];
  for (const [index, { share, color }] of segments.entries()) {
    const from = cursor;
    cursor = index === segments.length - 1 ? 1 : Math.min(1, cursor + share);
    stops.push(`${color} ${from * 100}% ${cursor * 100}%`);
  }
  return stops.join(", ");
}
