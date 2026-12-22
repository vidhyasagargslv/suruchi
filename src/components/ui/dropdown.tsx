"use client";

import { Check, ChevronDown } from "lucide-react";
import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import styles from "./dropdown.module.css";

type Choice<T extends string> = { value: T; label: string };
type Props<T extends string> = {
  label: string;
  options: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
};

export function Dropdown<T extends string>({ label, options, value, onChange }: Props<T>) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const selected = Math.max(
    0,
    options.findIndex((x) => x.value === value),
  );
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  const [active, setActive] = useState(selected);
  const reduced = useReducedMotion();
  const prefix = useRef({ text: "", at: 0 });
  function show(index = selected) {
    const box = trigger.current?.getBoundingClientRect();
    if (box)
      setAbove(
        window.innerHeight - box.bottom < Math.min(300, options.length * 37 + 16) &&
          box.top > window.innerHeight - box.bottom,
      );
    setActive(index);
    setOpen(true);
  }
  function choose(index: number) {
    const next = options[index];
    setOpen(false);
    if (next && next.value !== value) onChange(next.value);
  }
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (e.target instanceof Node && !trigger.current?.parentElement?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open]);
  function keyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const last = options.length - 1;
    switch (e.key) {
      case "Escape":
        if (!open) return;
        e.stopPropagation();
        setOpen(false);
        break;
      case "ArrowDown":
      case "ArrowUp":
        if (!open) show();
        else setActive(Math.max(0, Math.min(last, active + (e.key === "ArrowDown" ? 1 : -1))));
        break;
      case "Home":
        show(0);
        break;
      case "End":
        show(last);
        break;
      case "Enter":
      case " ":
        if (open) choose(active);
        else show();
        break;
      default: {
        if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
        const now = Date.now();
        const text = (now - prefix.current.at < 500 ? prefix.current.text : "") + e.key.toLowerCase();
        prefix.current = { text, at: now };
        const index = options.findIndex((x) => x.label.toLowerCase().startsWith(text));
        if (index !== -1) show(index);
      }
    }
    e.preventDefault();
  }
  return (
    <div className={styles.root}>
      <button
        ref={trigger}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? id + "-" + active : undefined}
        disabled={!options.length}
        className={styles.trigger}
        onKeyDown={keyDown}
        onBlur={() => setOpen(false)}
        onClick={() => (open ? setOpen(false) : show())}
      >
        <span className={styles.width}>
          {options.map((option) => (
            <span key={option.value} aria-hidden={option.value !== value}>
              {option.label}
            </span>
          ))}
        </span>
        <ChevronDown aria-hidden size={15} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <m.ul
            id={id}
            ref={list}
            role="listbox"
            aria-label={label}
            className={styles.menu}
            data-above={above}
            initial={{ opacity: 0, y: reduced ? 0 : above ? 4 : -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : above ? 3 : -3 }}
            transition={{ duration: reduced ? 0 : 0.14, ease: "easeOut" }}
            onMouseDown={(e) => e.preventDefault()}
          >
            {options.map((option, index) => (
              <li
                key={option.value}
                id={id + "-" + index}
                role="option"
                aria-selected={option.value === value}
                data-active={index === active}
                onPointerMove={() => setActive(index)}
                onClick={() => choose(index)}
              >
                {option.label}
                {option.value === value && <Check aria-hidden size={14} />}
              </li>
            ))}
          </m.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
