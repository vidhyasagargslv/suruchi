"use client";

import { useAnimationControls } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/components/motion/use-prefers-reduced-motion";
import { Button } from "./button";
import {
  collapsedDrawer,
  collapsedModal,
  dialogCloseTransition,
  dialogOpenTransition,
  expandedDialog,
} from "./dialog-motion";
import styles from "./ui.module.css";

export function Dialog({
  title,
  trigger,
  children,
  variant = "modal",
}: Readonly<{ title: string; trigger: ReactNode; children: ReactNode; variant?: "modal" | "drawer" }>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const collapsed = useRef(expandedDialog);
  const animationId = useRef(0);
  const controls = useAnimationControls();
  const reducedMotion = usePrefersReducedMotion();
  const titleId = useId();

  useEffect(() => {
    if (!reducedMotion) return;
    const node = dialog.current;
    if (!node?.open) return;

    // A live preference change also interrupts an in-flight animation.
    animationId.current += 1;
    controls.stop();
    if (node.dataset.motion === "closing") node.close();
    else {
      controls.set(expandedDialog);
      node.dataset.motion = "open";
    }
  }, [controls, reducedMotion]);

  function open(triggerNode: HTMLButtonElement) {
    const node = dialog.current;
    if (!node || node.open) return;

    animationId.current += 1;
    opener.current = triggerNode;
    controls.set(expandedDialog);
    node.showModal();
    if (reducedMotion) {
      node.dataset.motion = "open";
      return;
    }

    if (variant === "modal") {
      collapsed.current = collapsedModal(triggerNode.getBoundingClientRect(), node.getBoundingClientRect());
    } else {
      const style = getComputedStyle(node);
      const mobile = style.getPropertyValue("--dialog-edge").trim() === "bottom";
      collapsed.current = collapsedDrawer(mobile ? "bottom" : style.direction === "rtl" ? "left" : "right");
    }

    controls.set(collapsed.current);
    node.dataset.motion = "open";
    void controls.start(expandedDialog, dialogOpenTransition);
  }

  async function close() {
    const node = dialog.current;
    if (!node?.open || node.dataset.motion === "closing") return;

    if (reducedMotion) {
      node.close();
      return;
    }

    const id = ++animationId.current;
    node.dataset.motion = "closing";
    // Keep the browser's native modal and focus containment active during the exit.
    await controls.start(collapsed.current, dialogCloseTransition);
    if (animationId.current === id && node.open) node.close();
  }

  return (
    <>
      <Button aria-haspopup="dialog" onClick={(event) => open(event.currentTarget)}>
        {trigger}
      </Button>
      <m.dialog
        ref={dialog}
        className={styles.dialog}
        data-variant={variant}
        aria-labelledby={titleId}
        initial={false}
        animate={controls}
        onCancel={(event) => {
          event.preventDefault();
          void close();
        }}
        onClose={() => {
          const node = dialog.current;
          if (!node || node.open) return;
          animationId.current += 1;
          delete node.dataset.motion;
          controls.stop();
          opener.current?.focus();
        }}
      >
        <div className={styles.dialogHeader}>
          <h2 id={titleId}>{title}</h2>
          <Button size="small" variant="ghost" aria-label={`Close ${title}`} onClick={() => { void close(); }}>
            <span aria-hidden="true">×</span>
          </Button>
        </div>
        {children}
      </m.dialog>
    </>
  );
}
