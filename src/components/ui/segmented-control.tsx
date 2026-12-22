"use client";

import { useId, useState } from "react";
import styles from "./ui.module.css";

export interface SegmentOption {
  value: string;
  label: string;
}

export interface SegmentedControlProps {
  label: string;
  options: readonly SegmentOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
}

export function SegmentedControl({ label, options, value, defaultValue, onValueChange }: SegmentedControlProps) {
  const id = useId();
  const [localValue, setLocalValue] = useState(defaultValue);
  const current = value ?? (options.some((option) => option.value === localValue)
    ? localValue : options[0]?.value);

  if (options.length === 0) return null;

  return (
    <fieldset className={styles.segmentGroup}>
      <legend className={styles.visuallyHidden}>{label}</legend>
      {options.map((option) => (
        <label key={option.value} className={styles.segmentLabel}>
          <input
            className={styles.visuallyHidden}
            type="radio"
            name={id}
            value={option.value}
            checked={current === option.value}
            onChange={() => {
              if (value === undefined) setLocalValue(option.value);
              onValueChange?.(option.value);
            }}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
