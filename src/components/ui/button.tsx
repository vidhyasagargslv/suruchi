import type { ComponentPropsWithRef } from "react";
import styles from "./form-controls.module.css";

type ButtonProps = ComponentPropsWithRef<"button"> & {
  variant?: "default" | "dark" | "plain" | "view-all" | "liquid";
};

export function Button({ variant = "default", type = "button", className, ...props }: ButtonProps) {
  const style = variant === "liquid" ? styles.liquid : variant === "default" ? null : variant;
  return (
    <button type={type} className={[style, className].filter(Boolean).join(" ") || undefined} {...props} />
  );
}
