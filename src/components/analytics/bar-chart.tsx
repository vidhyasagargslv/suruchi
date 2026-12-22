import { Reveal } from "@/components/motion/reveal";
import { BarGrid } from "./bar-grid";
import { barGeometry, chartColor, formatNumber, getBarValues, type ChartPoint, type CommonSeries } from "./chart-data";
import { InteractiveBars } from "./interactive-bars";
import styles from "./analytics.module.css";

export interface BarChartProps {
  label: string;
  series: readonly CommonSeries[];
  points: readonly ChartPoint[];
  formatValue?: (value: number) => string;
  interactive?: boolean;
  selectedPointId?: string | null;
  onPointSelect?: (id: string | null) => void;
  animate?: boolean;
  emptyMessage?: string;
}

/** Render single or grouped series on one shared scale. Missing values are not zero. */
export function BarChart({
  label, series, points, formatValue = formatNumber, interactive = false, selectedPointId, onPointSelect, animate = false,
  emptyMessage = "No chart data yet.",
}: BarChartProps) {
  const { low, high, hasData, values } = getBarValues(points, series);

  if (!points.length || !series.length || !hasData) {
    return <figure className={styles.chart}><figcaption>{label}</figcaption><p className={styles.empty}>{emptyMessage}</p></figure>;
  }

  const renderedSeries = series.map(({ id, label, tone }, index) => ({ id, label, color: chartColor(index, tone) }));
  const renderedPoints = points.map(({ id, label, displayValues }, pointIndex) => ({
    id,
    label,
    bars: series.map(({ id }, seriesIndex) => {
      const value = values[pointIndex][seriesIndex];
      return {
        id,
        display: displayValues?.[id] ?? (value === null ? "Not available" : formatValue(value)),
        height: value === null ? 0 : barGeometry(value, low, high),
        negative: value !== null && value < 0,
      };
    }),
  }));
  const baseline = barGeometry(low, low, high);
  const grid = { series: renderedSeries, points: renderedPoints, baseline };
  const content = (
    <>
      <figcaption>{label}</figcaption>
      <ul className={styles.chartLegend}>
        {renderedSeries.map(({ id, label, color }) => (
          <li key={id}><span className={styles.swatch} style={{ background: color }} aria-hidden="true" />{label}</li>
        ))}
      </ul>
      {interactive ? <InteractiveBars {...grid} selectedPointId={selectedPointId} onPointSelect={onPointSelect} /> : <div aria-hidden="true"><BarGrid {...grid} /></div>}
      <details className={styles.chartDetails}>
        <summary>View chart data</summary>
        <div className={styles.tableViewport}>
          <table>
            <caption className={styles.visuallyHidden}>{label}</caption>
            <thead>
              <tr><th scope="col">Period</th>{renderedSeries.map(({ id, label }) => <th key={id} scope="col">{label}</th>)}</tr>
            </thead>
            <tbody>
              {renderedPoints.map((point) => (
                <tr key={point.id}>
                  <th scope="row">{point.label}</th>
                  {point.bars.map(({ id, display }) => <td key={id}>{display}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
  return animate ? (
    <Reveal as="figure" className={styles.chart}>{content}</Reveal>
  ) : <figure className={styles.chart}>{content}</figure>;
}
