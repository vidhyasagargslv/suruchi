"use client";

import { useState } from "react";
import { BarGrid, type BarGridProps } from "./bar-grid";
import styles from "./analytics.module.css";

interface InteractiveBarProps extends BarGridProps {
  selectedPointId?: string | null;
  onPointSelect?: (id: string | null) => void;
}

export function InteractiveBars({ selectedPointId, onPointSelect, ...props }: InteractiveBarProps) {
  const [localPinned, setLocalPinned] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const controlled = selectedPointId !== undefined;
  const pinned = controlled ? selectedPointId : localPinned;
  const select = (next: string | null) => {
    if (!controlled) setLocalPinned(next);
    onPointSelect?.(next);
  };
  const active = props.points.find(({ id }) => id === (hovered ?? focused ?? pinned));

  return (
    <>
      <BarGrid
        {...props}
        interaction={{
          active: active?.id ?? null,
          pinned,
          onSelect: (id) => select(pinned === id ? null : id),
          onHover: setHovered,
          onFocus: setFocused,
          onClear: () => select(null),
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
