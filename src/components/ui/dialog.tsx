"use client";

import { useId, useRef, type ReactNode } from "react";
import { Button } from "./button";
import styles from "./ui.module.css";

export function Dialog({
  title,
  trigger,
  children,
  variant = "modal",
}: Readonly<{ title: string; trigger: ReactNode; children: ReactNode; variant?: "modal" | "drawer" }>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();

  return (
    <>
      <Button
        aria-haspopup="dialog"
        onClick={(event) => {
          const node = dialog.current;
          if (!node || node.open) return;
          opener.current = event.currentTarget;
          node.showModal();
        }}
      >
        {trigger}
      </Button>
      <dialog
        ref={dialog}
        className={styles.dialog}
        data-variant={variant}
        aria-labelledby={titleId}
        onClose={() => opener.current?.focus()}
      >
        <div className={styles.dialogHeader}>
          <h2 id={titleId}>{title}</h2>
          <Button size="small" variant="ghost" aria-label={`Close ${title}`} onClick={() => dialog.current?.close()}>
            <span aria-hidden="true">×</span>
          </Button>
        </div>
        {children}
      </dialog>
    </>
  );
}
