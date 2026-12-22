"use client";

import * as m from "motion/react-m";
import { useReducedMotion } from "motion/react";
import { useId } from "react";

export function Tabs<T extends string | number>({
  options,
  value,
  onChange,
  label,
  variant = "switch",
  format = String,
}: {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  variant?: "tabs" | "switch";
  format?: (value: T) => string;
}) {
  const id = useId();
  const reduce = useReducedMotion();
  return (
    <div className={variant} role="group" aria-label={label}>
      {options.map((x) => (
        <button
          type="button"
          key={x}
          aria-pressed={x === value}
          onClick={() => {
            if (x !== value) onChange(x);
          }}
        >
          {x === value && (
            <m.span
              className="tab-highlight"
              aria-hidden="true"
              layoutId={id}
              initial={false}
              transition={
                reduce ? { duration: 0 } : { type: "spring", stiffness: 480, damping: 38, mass: 0.85 }
              }
            />
          )}
          <span className="tab-label" data-label={format(x)}>
            {format(x)}
          </span>
        </button>
      ))}
    </div>
  );
}
