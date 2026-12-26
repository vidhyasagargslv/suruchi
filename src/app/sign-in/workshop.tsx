"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore, type MouseEvent } from "react";
import { nextColorScheme, setTheme, subscribeToColorScheme } from "@/components/theme/theme-store";
import { supportsWorkshopMotion } from "./workshop-motion";
import styles from "./workshop.module.css";

function subscribeToVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

function workshopActive() {
  const memory = "deviceMemory" in navigator ? navigator.deviceMemory : undefined;
  return !document.hidden && supportsWorkshopMotion(
    navigator.hardwareConcurrency,
    typeof memory === "number" ? memory : undefined,
  );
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
  const active = useSyncExternalStore(subscribeToVisibility, workshopActive, () => false);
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
      <div className={styles.scene} aria-hidden="true" data-active={active}>
        <span className={styles.wheel}>
          <svg viewBox="0 0 64 64" fill="none" strokeLinecap="round">
            <path d="M2 32H62 M17 6L47 58 M17 58L47 6" stroke="#441906" strokeWidth="8" />
            <path d="M2 31H62 M16 6L46 58 M16 58L46 6" stroke="#955026" strokeWidth="5" />
            <path d="M2 30H62 M15 6L45 58 M15 58L45 6" stroke="#c8864e" strokeWidth="1.5" />
          </svg>
        </span>
        <span className={styles.spindle} />
        <span className={styles.milk} />
        <span className={styles.ripple} />
        <svg className={styles.steam} viewBox="0 0 60 100" fill="none">
          <path d="M30 98 C76 66 0 60 30 26 Q40 14 31 1" stroke="currentColor" strokeWidth="3" />
        </svg>
        <span className={styles.fire} />
        <span className={styles.pour} />
      </div>
    </>
  );
}
