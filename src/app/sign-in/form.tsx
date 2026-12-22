"use client";

import { ArrowRight, Mail } from "lucide-react";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, PasswordInput } from "@/components/ui/input";
import { signIn } from "@/lib/auth/actions";
import styles from "./sign-in.module.css";

export function SignInForm() {
  const [email, setEmail] = useState("");
  const [state, action, pending] = useActionState(signIn, { error: null });

  return (
    <form className={styles.form} action={action} aria-busy={pending}>
      <Input
        label="Email address"
        icon={<Mail aria-hidden size={19} />}
        id="email"
        type="email"
        name="email"
        placeholder="you@company.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        autoComplete="username"
        maxLength={254}
        required
      />
      <PasswordInput
        label="Password"
        id="password"
        name="password"
        placeholder="Enter your password"
        autoComplete="current-password"
        maxLength={1024}
        required
      />
      {state.error && !pending && <p className={styles.error} role="alert">{state.error}</p>}
      <Button variant="liquid" className={styles.submit} type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
        {!pending && <ArrowRight aria-hidden size={19} />}
      </Button>
    </form>
  );
}
