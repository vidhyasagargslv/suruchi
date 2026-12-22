import type { CSSProperties } from "react";
import type { RenderedPoint, RenderedSeries } from "./chart-data";
import styles from "./analytics.module.css";

export interface BarGridProps {
  series: readonly RenderedSeries[];
  points: readonly RenderedPoint[];
  baseline: number;
  animate: boolean;
}

interface Interaction {
  active: string | null;
  pinned: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  onFocus: (id: string | null) => void;
  onClear: () => void;
}

export function BarGrid({
  series, points, baseline, animate, interaction,
}: BarGridProps & { interaction?: Interaction }) {
  const geometry = {
    "--baseline": `${baseline}%`,
    "--columns": points.length,
  } as CSSProperties;
  const step = Math.ceil(points.length / 8);

  return (
    <div className={styles.barViewport}>
      <div className={styles.barGrid} style={geometry} data-animate={animate || undefined}>
        <div className={styles.barPlot}>
          <div className={styles.barBackdrop} aria-hidden="true" />
          {points.map((point, index) => {
            const bars = <span className={styles.bars} aria-hidden="true">{point.bars.map((bar, seriesIndex) => (
              <span key={bar.id} className={styles.barLane}>
                {bar.height > 0 && (
                  <span
                    className={styles.barFill}
                    data-negative={bar.negative || undefined}
                    style={{ background: series[seriesIndex].color, height: `${bar.height}%` }}
                  />
                )}
              </span>
            ))}</span>;
            const tick = <span className={styles.barTick} aria-hidden="true">
              {index % step === 0 || index === points.length - 1 ? point.label : null}
            </span>;

            return (
              <div className={styles.barColumn} key={point.id}>
                {interaction ? (
                  <button
                    type="button"
                    className={styles.barPoint}
                    aria-label={[point.label, ...point.bars.map((bar, seriesIndex) => `${series[seriesIndex].label}: ${bar.display}`)].join(", ")}
                    aria-pressed={interaction.pinned === point.id}
                    data-active={interaction.active === point.id || undefined}
                    onClick={() => interaction.onSelect(point.id)}
                    onPointerEnter={(event) => {
                      if (event.pointerType === "mouse") interaction.onHover(point.id);
                    }}
                    onPointerLeave={() => interaction.onHover(null)}
                    onFocus={() => interaction.onFocus(point.id)}
                    onBlur={() => interaction.onFocus(null)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape" && interaction.pinned) {
                        event.stopPropagation();
                        interaction.onClear();
                      }
                    }}
                  >
                    {bars}
                  </button>
                ) : bars}
                {tick}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
