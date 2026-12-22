"use client";

import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useId, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import styles from "./form-controls.module.css";

type InputProps = Omit<ComponentPropsWithoutRef<"input">, "children"> & {
  label: string;
  icon?: ReactNode;
  action?: ReactNode;
};

export function Input({ label, icon, action, id, ...props }: InputProps) {
  const fallback = useId();
  const fieldId = id ?? fallback;
  return (
    <div className={styles.control}>
      <label htmlFor={fieldId}>{label}</label>
      <div className={styles.field}>
        {icon}
        <input id={fieldId} {...props} />
        {action}
      </div>
    </div>
  );
}

export function PasswordInput(props: Omit<InputProps, "type" | "icon" | "action">) {
  const fallback = useId();
  const id = props.id ?? fallback;
  const [visible, setVisible] = useState(false);
  const VisibilityIcon = visible ? EyeOff : Eye;
  return (
    <Input
      {...props}
      id={id}
      type={visible ? "text" : "password"}
      icon={<LockKeyhole aria-hidden size={19} />}
      action={
        <button
          className={styles.reveal}
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-controls={id}
          onClick={() => setVisible(!visible)}
        >
          <VisibilityIcon aria-hidden size={19} />
        </button>
      }
    />
  );
}
