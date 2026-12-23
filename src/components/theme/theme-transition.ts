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
  const { incoming, outgoing } = gheeWave(window.innerWidth, window.innerHeight, rect.left + rect.width / 2);
  const timing = { duration: 0.64, ease: [0.37, 0.04, 0.26, 1] } as const;

  animateView(() => setTheme(theme), { interrupt: "immediate" })
    .old({ clipPath: outgoing }, timing)
    .new({ clipPath: incoming }, timing);
}
