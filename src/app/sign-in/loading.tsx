"use client";

import { watchSkeleton } from "@/components/motion/skeleton-reveal";
import styles from "./sign-in.module.css";

export default function Loading() {
  return (
    <div ref={watchSkeleton} data-skeleton="" className={styles.loading} role="status" aria-label="Checking your session">
      <span /><span /><span /><span /><span />
    </div>
  );
}
