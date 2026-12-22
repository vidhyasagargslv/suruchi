"use client";

import { useSyncExternalStore } from "react";
import { Dropdown } from "../ui/dropdown";
import { themeOptions } from "./preferences";
import { getServerTheme, getTheme, setTheme, subscribeToTheme } from "./theme-store";
import styles from "./theme.module.css";

export function ThemeToggle({ className }: { className?: string }) {
  const preference = useSyncExternalStore(subscribeToTheme, getTheme, getServerTheme);

  return (
    <div className={[styles.field, className].filter(Boolean).join(" ")}>
      <span>Theme</span>
      <Dropdown label="Theme" value={preference} onChange={setTheme} options={themeOptions} />
    </div>
  );
}
