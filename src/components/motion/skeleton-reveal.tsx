"use client";

import { animate } from "motion/mini";
import { useLayoutEffect } from "react";

const watching = new WeakSet<HTMLElement>();
const reducedMotion = "(prefers-reduced-motion: reduce)";

function reveal(child: HTMLElement) {
  const opacity = child.style.opacity;
  const transition = animate(child, { opacity: [0.55, 1] }, { duration: 0.175, ease: "easeOut" });
  void transition.then(() => {
    child.style.opacity = opacity;
  });
}

// Attach only while a placeholder is on screen. Observe its immediate parent
// so a route change removing the whole panel cannot fade the next page.
export function watchSkeleton(loader: HTMLElement | null) {
  if (!loader || watching.has(loader) || matchMedia(reducedMotion).matches) return;
  watching.add(loader);
  requestAnimationFrame(() => {
    const parent = loader.parentElement;
    if (!parent || !loader.isConnected || parent.closest("[data-skeleton]")) return;
    const observer = new MutationObserver((changes) => {
      if (loader.parentElement === parent) return;
      observer.disconnect();
      if (!parent.isConnected || matchMedia(reducedMotion).matches) return;

      // Preserve existing rows and controls. A full report fallback must
      // resolve to its own screen, even on rapid sidebar switches.
      const screen = loader.dataset.skeleton;
      for (const { addedNodes } of changes) {
        for (const child of addedNodes) {
          if (!(child instanceof HTMLElement) || child.parentElement !== parent || child.hidden) continue;
          // Next can stream a second fallback for a lazy report module.
          if (child.hasAttribute("data-skeleton")) {
            watchSkeleton(child);
            continue;
          }
          if (screen && child.dataset.reportScreen !== screen) continue;
          if (child.matches("script, template, [role=alert], .scroll-trigger")) continue;
          if (child.querySelector("[role=alert], .report-skeleton")) continue;
          reveal(child);
        }
      }
    });
    observer.observe(parent, { childList: true });
  });
}

// Streamed Suspense fallbacks can be replaced without ever attaching React refs.
export function StreamedSkeletons() {
  useLayoutEffect(() => {
    document.querySelectorAll<HTMLElement>("[data-skeleton]").forEach(watchSkeleton);
  }, []);
  return null;
}
