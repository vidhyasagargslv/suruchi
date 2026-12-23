import type { ReactNode } from "react";
import Image from "next/image";
import { Brand } from "@/components/brand";
import illustration from "./ghee.webp";
import styles from "./sign-in.module.css";

export function SignInShell({ children }: { children: ReactNode }) {
  return (
    <main className={styles.page}>
      <div className={styles.art}>
        <Image src={illustration} alt="" fill preload sizes="(max-width: 760px) min(100vw, 384px), min(44vw, 464px)" />
      </div>
      <section className={styles.panel} aria-labelledby="sign-in-title">
        <Brand className={styles.brand} />
        <h1 id="sign-in-title">Welcome back</h1>
        <p className={styles.description}>Sign in to your Suruchi dashboard.</p>
        {children}
      </section>
    </main>
  );
}
