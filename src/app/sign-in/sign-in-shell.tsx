import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { Workshop } from "./workshop";
import styles from "./sign-in.module.css";

export function SignInShell({ children }: { children: ReactNode }) {
  return (
    <main className={styles.page} data-sign-in="">
      <Workshop />
      <section className={styles.panel} aria-labelledby="sign-in-title">
        <Brand className={styles.brand} />
        <h1 id="sign-in-title">Welcome back</h1>
        <p className={styles.description}>Sign in to your Suruchi dashboard.</p>
        {children}
      </section>
    </main>
  );
}
