"use client";

import { animate } from "motion";
import { useInView } from "motion/react";
import { useLayoutEffect, useRef } from "react";
import { usePrefersReducedMotion } from "@/components/motion/use-prefers-reduced-motion";
import { formatMetricNumber, getCountSnapshot, type CountSnapshot, type MetricNumberFormat } from "./metric-format";
import styles from "./analytics.module.css";

export function CountUp({ value, format = "count" }: { value: number; format?: MetricNumberFormat }) {
  const wrapper = useRef<HTMLSpanElement>(null);
  const visual = useRef<HTMLSpanElement>(null);
  const previous = useRef<CountSnapshot | null>(null);
  const displayedValue = useRef<number | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const inView = useInView(wrapper, { once: true, amount: "some" });
  const formatted = formatMetricNumber(value, format);

  useLayoutEffect(() => {
    const node = visual.current;
    if (!node) return;

    const write = (number: number) => {
      displayedValue.current = number;
      const text = formatMetricNumber(number, format);
      if (node.textContent !== text) node.textContent = text;
    };

    if (!inView) {
      write(value);
      return;
    }

    const current = getCountSnapshot(previous.current, value, format, reducedMotion, displayedValue.current);
    previous.current = current;
    if (reducedMotion || !Number.isFinite(value - current.start) || formatMetricNumber(current.start, format) === formatted) {
      write(value);
      return;
    }

    write(current.start);
    const playback = animate(current.start, value, {
      type: "tween",
      duration: 0.58,
      ease: [0.22, 0.8, 0.28, 1],
      onUpdate: write,
      onComplete: () => write(value),
    });
    return () => playback.stop();
  }, [format, formatted, inView, reducedMotion, value]);

  return (
    <span className={styles.count} ref={wrapper}>
      <span className={styles.visuallyHidden}>{formatted}</span>
      <span className={styles.countSizer} aria-hidden="true">{formatted}</span>
      <span className={styles.countVisual} ref={visual} aria-hidden="true" data-count-up="">{formatted}</span>
    </span>
  );
}
