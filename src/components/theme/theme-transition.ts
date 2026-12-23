import { animateView } from "motion";
import { gheeWave } from "./ghee-wave.ts";
import { setTheme } from "./theme-store.ts";

export function switchColorScheme(theme: "light" | "dark", button: HTMLElement) {
  if (
    !document.startViewTransition ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    !window.CSS?.supports("clip-path", 'path("M 0 0 L 1 1 Z")')
  ) {
    setTheme(theme);
    return;
  }

  // Capture the icon before the profile menu closes, including keyboard activation.
  const rect = (button.querySelector("svg") ?? button).getBoundingClientRect();
  const { incoming, outgoing } = gheeWave(
    window.innerWidth, window.innerHeight, rect.left + rect.width / 2, theme,
  );

  // One clock for the two masks and the reflection between them.
  animateView(() => setTheme(theme), {
    interrupt: "immediate",
    duration: 0.72,
    ease: [0.38, 0.02, 0.29, 1],
  })
    .old({ clipPath: outgoing })
    .new({ clipPath: incoming });
}
