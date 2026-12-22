import type { Metadata } from "next";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { SignInForm } from "./form";
import styles from "./sign-in.module.css";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };
export default function SignInPage() {
  return (
    <main className={styles.page}>
      <section className={styles.card} aria-labelledby="sign-in-title">
        <p className={styles.brand}>Suruchi · Owner workspace</p>
        <h1 id="sign-in-title">Sign in</h1>
        <p className={styles.description}>Use the account provided by your workspace administrator.</p>
        <SignInForm />
        <ThemeToggle />
      </section>
    </main>
  );
}
