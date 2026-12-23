"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { Icon } from "./icon";
import { mountModal } from "./modal-motion";

export function Modal({
  title,
  onClose,
  children,
  sheet = false,
  busy = false,
  subtitle,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  sheet?: boolean;
  busy?: boolean;
  subtitle?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const motion = useRef<ReturnType<typeof mountModal> | null>(null);
  const id = useId();
  useLayoutEffect(() => {
    if (!ref.current) return;
    const controller = mountModal(ref.current);
    motion.current = controller;
    return () => {
      motion.current = null;
      controller.dispose();
    };
  }, []);

  function dismiss() {
    if (!busy) motion.current?.dismiss(onClose);
  }

  return (
    <dialog
      className={sheet ? "panel pop" : ""}
      aria-labelledby={id}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            dismiss();
        }
      }}
    >
      <div className="modal-heading">
        <div>
          <h2 id={id}>{title}</h2>
          {subtitle && <div className="modal-subtitle">{subtitle}</div>}
        </div>
        <button aria-label="Close" disabled={busy} onClick={dismiss}>
          <Icon name="close" />
        </button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}
