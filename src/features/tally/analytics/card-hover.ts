import type { PointerEvent } from "react";

export function nearestEdgeOffset(
  { top, bottom, left, right }: Pick<DOMRect, "top" | "bottom" | "left" | "right">,
  x: number,
  y: number,
) {
  const horizontal = Math.min(Math.abs(x - left), Math.abs(right - x));
  const vertical = Math.min(Math.abs(y - top), Math.abs(bottom - y));
  if (vertical <= horizontal) return y < (top + bottom) / 2 ? "0 -100%" : "0 100%";
  return x < (left + right) / 2 ? "-100% 0" : "100% 0";
}

export function trackCardHover(event: PointerEvent<HTMLButtonElement>) {
  if (event.pointerType === "touch") return;
  const card = event.currentTarget;
  const offset = nearestEdgeOffset(card.getBoundingClientRect(), event.clientX, event.clientY);
  card.style.setProperty("--card-edge", offset);
  card.dataset.hover = event.type === "pointerenter" ? "enter" : "exit";
}
