import { spring } from "motion";

type Box = Pick<DOMRect, "left" | "top" | "width" | "height">;
type Viewport = Pick<DOMRect, "width" | "height">;

export const settleMs = 480;
const response = spring({
  keyframes: [0, 1],
  stiffness: 420,
  damping: 26,
  mass: 0.9,
  restDelta: 0.001,
  restSpeed: 0.01,
});

// Sample once. The browser interpolates the transforms on the compositor.
const progress = Array.from({ length: 49 }, (_, i) =>
  i === 48 ? 1 : Math.min(1.053, response.next(i * 10).value),
);

// Bound both the trigger and the spring overshoot. A sheet can sit flush
// against an edge, while centered dialogs keep a small gap around them.
function fitAxis(start: number, size: number, offset: number, scale: number, limit: number) {
  const gap = Math.max(0, Math.min(8, start, limit - start - size));
  const length = Math.min(size * scale, limit - 2 * gap);
  const center = start + size / 2;
  const margin = gap + length / 2;
  return {
    offset: Math.max(margin, Math.min(limit - margin, center + offset)) - center,
    scale: length / size,
  };
}

export function modalFrames(box: Box, source: Box | null, current?: Box, viewport?: Viewport) {
  const target = source?.width && source.height ? source : null;
  const x = target ? target.left - box.left + (target.width - box.width) / 2 : 0;
  const y = target ? target.top - box.top + (target.height - box.height) / 2 : 12;
  const sx = target ? target.width / box.width : 0.96;
  const sy = target ? target.height / box.height : 0.96;
  // Stop at first contact on exit. Overshooting a thin row can invert the dialog.
  const dx = current ? current.left - box.left + (current.width - box.width) / 2 : 0;
  const dy = current ? current.top - box.top + (current.height - box.height) / 2 : 0;
  const width = current ? current.width / box.width : 1;
  const height = current ? current.height / box.height : 1;
  const steps = current ? progress.slice(0, 16) : progress;
  return steps.map((value) => {
    const amount = current ? Math.min(1, value) : 1 - value;
    const mix = (a: number, b: number) => a + (b - a) * amount;
    const horizontal = fitAxis(box.left, box.width, mix(dx, x), mix(width, sx), viewport?.width ?? Infinity);
    const vertical = fitAxis(box.top, box.height, mix(dy, y), mix(height, sy), viewport?.height ?? Infinity);
    return {
      transform: `translate(${horizontal.offset}px, ${vertical.offset}px) scale(${horizontal.scale}, ${vertical.scale})`,
    };
  });
}

export function mountModal(dialog: HTMLDialogElement) {
  const trigger = document.activeElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const animations: Animation[] = [];
  const viewport = () => ({
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight,
  });
  let resize: ResizeObserver | undefined;
  const source = () => trigger instanceof HTMLButtonElement && trigger.isConnected
    ? trigger.getBoundingClientRect() : null;

  function cancel() {
    resize?.disconnect();
    for (const animation of animations) {
      animation.onfinish = null;
      animation.cancel();
    }
    animations.length = 0;
  }

  dialog.toggleAttribute("data-page-scroll", window.innerWidth > document.documentElement.clientWidth);
  dialog.showModal();
  if (!reduce.matches) {
    const box = dialog.getBoundingClientRect();
    const entrance = dialog.animate(modalFrames(box, source(), undefined, viewport()), settleMs);
    // Transforms are relative to the original size. Drop stale frames when
    // fetched content replaces the skeleton or the viewport changes size.
    resize = new ResizeObserver(() => {
      if (dialog.offsetHeight !== Math.round(box.height) || dialog.offsetWidth !== Math.round(box.width)) {
        entrance.cancel();
        resize?.disconnect();
      }
    });
    resize.observe(dialog);
    entrance.onfinish = () => resize?.disconnect();
    animations.push(
      entrance,
      dialog.animate({ opacity: [0.35, 1] }, 130),
      ...Array.from(dialog.children, (child) =>
        child.animate({ opacity: [0, 1] }, { delay: 75, duration: 115, fill: "backwards" }),
      ),
    );
  }

  return {
    dismiss(done: () => void) {
      if (dialog.hasAttribute("data-closing")) return;
      dialog.setAttribute("data-closing", "");
      if (reduce.matches) return done();

      // Capture the visible geometry before interrupting an unfinished entrance.
      const current = dialog.getBoundingClientRect();
      const opacity = getComputedStyle(dialog).opacity;
      const children = Array.from(dialog.children, (child) => ({
        child, opacity: getComputedStyle(child).opacity,
      }));
      cancel();
      const box = dialog.getBoundingClientRect();
      const frames = modalFrames(box, source(), current, viewport());
      const exit = dialog.animate(frames, { duration: 210, fill: "forwards" });
      animations.push(
        exit,
        dialog.animate({ opacity: [opacity, "0"] }, { duration: 210, easing: "ease-in", fill: "forwards" }),
        ...children.map(({ child, opacity }) =>
          child.animate({ opacity: [opacity, "0"] }, { duration: 80, fill: "forwards" }),
        ),
      );
      exit.onfinish = done;
    },
    dispose() {
      cancel();
      dialog.close();
      dialog.removeAttribute("data-closing");
      dialog.removeAttribute("data-page-scroll");
    },
  };
}
