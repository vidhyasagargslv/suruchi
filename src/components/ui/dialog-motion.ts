const transformRest = { restDelta: 0.001, restSpeed: 0.01 };
const positionRest = { restDelta: 0.15, restSpeed: 3 };
const openSpring = { type: "spring", stiffness: 430, damping: 37, mass: 0.82 } as const;
const closeSpring = { type: "spring", stiffness: 520, damping: 43, mass: 0.8 } as const;

export const dialogOpenTransition = {
  x: { ...openSpring, ...positionRest },
  y: { ...openSpring, ...positionRest },
  scale: { ...openSpring, ...transformRest },
  opacity: { type: "tween", duration: 0.17, ease: "easeOut" },
} as const;

export const dialogCloseTransition = {
  x: { ...closeSpring, ...positionRest },
  y: { ...closeSpring, ...positionRest },
  scale: { ...closeSpring, ...transformRest },
  opacity: { type: "tween", duration: 0.16, ease: "easeIn" },
} as const;

export const expandedDialog = { opacity: 1, scale: 1, x: 0, y: 0 };

type Box = Pick<DOMRectReadOnly, "x" | "y" | "width" | "height">;

/** A little toward the trigger, never across the whole screen. */
export function collapsedModal(opener: Box, panel: Box) {
  let x = (opener.x + opener.width / 2 - panel.x - panel.width / 2) * 0.1;
  let y = (opener.y + opener.height / 2 - panel.y - panel.height / 2) * 0.1;
  const distance = Math.hypot(x, y);
  if (distance > 20) {
    x *= 20 / distance;
    y *= 20 / distance;
  }
  return { opacity: 0, scale: 0.93, x, y };
}

export function collapsedDrawer(edge: "left" | "right" | "bottom") {
  return {
    opacity: 0,
    scale: 0.98,
    x: edge === "left" ? -28 : edge === "right" ? 28 : 0,
    y: edge === "bottom" ? 28 : 0,
  };
}
