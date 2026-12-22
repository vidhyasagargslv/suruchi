"use client";

import { RotateCcw } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import packshot from "./assets/ghee-packshot.webp";
import stream from "./assets/ghee-stream.webp";
import styles from "./shell.module.css";

export function GheePour() {
  const [replay, setReplay] = useState(0);

  return (
    <div className={styles.pour}>
      <div
        className={styles.pourArt}
        role="img"
        aria-label="A spoon pouring golden ghee into a Suruchi jar"
      >
        <Image className={styles.packshot} src={packshot} alt="" unoptimized draggable={false} />
        <Image
          key={replay}
          className={styles.stream}
          data-replay={replay !== 0 || undefined}
          src={stream}
          alt=""
          unoptimized
          draggable={false}
        />
      </div>
      <button
        className={styles.replay}
        type="button"
        aria-label="Replay the Suruchi ghee pour"
        title="Replay pour"
        onClick={() => setReplay((previous) => previous + 1)}
      >
        <RotateCcw aria-hidden="true" size={15} strokeWidth={2} />
      </button>
    </div>
  );
}
