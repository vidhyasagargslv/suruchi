"use client";

import { useSyncExternalStore } from "react";
import { parseTheme, themeOptions } from "./preferences";
import { getServerTheme, getTheme, setTheme, subscribeToTheme } from "./theme-store";
import styles from "./theme.module.css";

export function ThemeToggle({ className }: { className?: string }) {
  const preference = useSyncExternalStore(subscribeToTheme, getTheme, getServerTheme);

  return (
    <label className={[styles.field, className].filter(Boolean).join(" ")}>
      <span>Theme</span>
      <select value={preference} onChange={(event) => setTheme(parseTheme(event.currentTarget.value))}>
        {themeOptions.map(({ label, value }) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </label>
  );
}
