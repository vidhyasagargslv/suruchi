"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore, type MouseEvent } from "react";
import { nextColorScheme, setTheme, subscribeToColorScheme } from "@/components/theme/theme-store";
import styles from "./workshop.module.css";

function subscribeToVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

// Warm the transition on intent, without adding Motion to the sign-in bundle.
function prepareTransition() {
  if (window.matchMedia("(prefers-reduced-motion: reduce), (update: slow)").matches) return null;
  return import("@/components/theme/theme-transition").catch(() => null);
}

async function toggleTheme(event: MouseEvent<HTMLButtonElement>) {
  const button = event.currentTarget;
  const target = nextColorScheme();
  const transition = await prepareTransition();
  if (!button.isConnected || target !== nextColorScheme()) return;
  if (transition) transition.switchColorScheme(target, button);
  else setTheme(target);
}

export function Workshop() {
  const hidden = useSyncExternalStore(subscribeToVisibility, () => document.hidden, () => false);
  const next = useSyncExternalStore(subscribeToColorScheme, nextColorScheme, () => "dark" as const);
  const label = `Switch to ${next} mode`;

  return (
    <>
      <button
        type="button"
        className={styles.toggle}
        aria-label={label}
        title={label}
        onPointerEnter={prepareTransition}
        onFocus={prepareTransition}
        onClick={toggleTheme}
      >
        {next === "light" ? <Sun aria-hidden /> : <Moon aria-hidden />}
      </button>
      <div className={styles.scene} aria-hidden="true" data-paused={hidden}>
        <svg className={styles.steam} viewBox="0 0 60 100" fill="none">
          <path d="M30 98 C76 66 0 60 30 26 Q40 14 31 1" stroke="currentColor" strokeWidth="3" />
        </svg>
        <span className={styles.fire} />
        <span className={styles.pour} />
      </div>
    </>
  );
}
