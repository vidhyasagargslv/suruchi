"use client";

import * as m from "motion/react-m";
import type { ButtonHTMLAttributes } from "react";
import { usePrefersReducedMotion } from "@/components/motion/use-prefers-reduced-motion";
import styles from "./ui.module.css";

// Motion reserves these names for its own gesture and animation callbacks.
type NativeButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
>;

export interface ButtonProps extends NativeButtonProps {
  variant?: "primary" | "secondary" | "ghost";
  size?: "small" | "normal";
}

const press = { y: 2 };
const hover = { y: -1 };
const transition = { duration: 0.12, ease: "easeOut" } as const;

export function Button({
  variant = "secondary",
  size = "normal",
  type = "button",
  className,
  disabled,
  ...props
}: ButtonProps) {
  const reducedMotion = usePrefersReducedMotion();
  const animate = !disabled && !reducedMotion;

  return (
    <m.button
      {...props}
      type={type}
      disabled={disabled}
      whileHover={animate ? hover : undefined}
      whileTap={animate ? press : undefined}
      transition={transition}
      data-variant={variant}
      data-size={size}
      className={className ? `${styles.button} ${className}` : styles.button}
    />
  );
}
