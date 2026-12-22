"use client";

import { useState } from "react";
import { BarGrid, type BarGridProps } from "./bar-grid";
import styles from "./analytics.module.css";

export function InteractiveBars(props: BarGridProps) {
  const [pinned, setPinned] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const active = props.points.find(({ id }) => id === (hovered ?? focused ?? pinned));

  return (
    <>
      <BarGrid
        {...props}
        interaction={{
          active: active?.id ?? null,
          pinned,
          onSelect: (id) => setPinned((current) => current === id ? null : id),
          onHover: setHovered,
          onFocus: setFocused,
          onClear: () => setPinned(null),
        }}
      />
      <p className={styles.chartReadout} aria-hidden="true">
        {active ? (
          <>
            <strong>{active.label}</strong>
            {active.bars.map((bar, index) => (
              <span key={bar.id}>{props.series[index].label}: {bar.display}</span>
            ))}
          </>
        ) : "Focus or select a period to see its values."}
      </p>
    </>
  );
}
