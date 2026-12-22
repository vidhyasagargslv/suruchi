"use client";

import { useActionState } from "react";
import { signIn } from "@/lib/auth/actions";
import styles from "./sign-in.module.css";

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, { error: null });
  return (
    <form className={styles.form} action={action} aria-busy={pending}>
      <label>Email <input type="email" name="email" autoComplete="username" maxLength={254} required /></label>
      <label>Password <input type="password" name="password" autoComplete="current-password" maxLength={1024} required /></label>
      {state.error && <p className={styles.error} role="alert">{state.error}</p>}
      <button type="submit" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
