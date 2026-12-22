"use client";

import { useState } from "react";
import { MetricCard } from "@/components/analytics/metrics";
import { Button } from "@/components/ui/button";
import styles from "./page.module.css";

export function MotionExamples() {
  const [alternate, setAlternate] = useState(false);

  return (
    <div className={styles.preview}>
      <h3>Number updates</h3>
      <div className={styles.stack}>
        <MetricCard
          label="Sample sales"
          value={alternate ? 48750 : 32000}
          detail="Fictional figures"
          format="inr"
          animate
        />
        <div className={styles.row}>
          <Button variant="secondary" onClick={() => setAlternate((current) => !current)}>
            Change sample amount
          </Button>
        </div>
      </div>
    </div>
  );
}
