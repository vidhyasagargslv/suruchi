import type { Metadata } from "next";
import Image from "next/image";
import { Brand } from "@/components/brand";
import illustration from "./ghee.webp";
import { redirect } from "next/navigation";
import { getReportingSession } from "@/lib/auth/reporting-access";
import { SignInForm } from "./form";
import styles from "./sign-in.module.css";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function SignInPage() {
  const session = await getReportingSession();
  if (session.status === "ok") redirect("/dashboard");

  return (
    <main className={styles.page}>
      <div className={styles.art}>
        <Image src={illustration} alt="" fill preload sizes="(max-width: 760px) min(100vw, 384px), min(44vw, 464px)" />
      </div>
      <section className={styles.panel} aria-labelledby="sign-in-title">
        <Brand className={styles.brand} />
        <h1 id="sign-in-title">Welcome back</h1>
        <p className={styles.description}>Sign in to your Suruchi dashboard.</p>
        <SignInForm />
      </section>
    </main>
  );
}
