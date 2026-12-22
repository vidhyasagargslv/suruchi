"use client";

import { useInView } from "motion/react";
import * as m from "motion/react-m";
import { useCallback, useRef, type ReactNode } from "react";
import { usePrefersReducedMotion } from "./use-prefers-reduced-motion";

const elements = { div: m.div, section: m.section, figure: m.figure, article: m.article };
const resting = { opacity: 1, y: 0 };
const entrance = { opacity: [0.74, 1], y: [6, 0] };
const ease = [0.22, 1, 0.36, 1] as const;

export interface RevealProps {
  as?: keyof typeof elements;
  children?: ReactNode;
  className?: string;
  enabled?: boolean;
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "data-emphasis"?: boolean;
}

/** Content is visible in server HTML; enhancement runs once on first view. */
export function Reveal({ as = "div", enabled = true, children, ...html }: RevealProps) {
  const element = useRef<HTMLElement>(null);
  const setElement = useCallback((node: HTMLElement | null) => { element.current = node; }, []);
  const reducedMotion = usePrefersReducedMotion();
  const inView = useInView(element, { once: true, amount: "some" });
  const active = enabled && inView && !reducedMotion;
  const Tag = elements[as];

  return (
    <Tag
      {...html}
      ref={setElement}
      initial={false}
      animate={active ? entrance : resting}
      transition={{ duration: active ? 0.28 : 0, ease }}
      data-reveal={active ? "played" : undefined}
    >
      {children}
    </Tag>
  );
}
