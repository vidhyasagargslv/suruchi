import Link from "next/link";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import styles from "./page.module.css";

export default function HomePage() {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <p className={styles.eyebrow}>Suruchi UI</p>
        <ThemeToggle />
        <h1>Component library</h1>
        <p className={styles.description}>
          Browse the reusable components and visual states from the Suruchi prototype.
        </p>
        <Link href="/dashboard" className={styles.link}>Open dashboard <span aria-hidden="true">→</span></Link>{" "}
        <Link href="/components" className={styles.link}>
          View components <span aria-hidden="true">→</span>
        </Link>
      </div>
    </main>
  );
}
