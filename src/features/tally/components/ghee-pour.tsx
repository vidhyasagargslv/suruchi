"use client";

import "./ghee-pour.css";
import Image from "next/image";
import { useEffect, useState } from "react";
import jar from "../assets/jar.webp";
import stream from "../assets/pour.webp";
import still from "../assets/still.webp";

export function GheePour() {
  const [active, setActive] = useState(false);
  const [replay, setReplay] = useState(0);
  useEffect(() => {
    const media = matchMedia("(min-width:1051px) and (prefers-reduced-motion:no-preference)");
    const update = () => setActive(media.matches && !document.hidden);
    update();
    media.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      media.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return (
    <button
      className="ghee-demo"
      disabled={!active}
      aria-label="Replay the Suruchi ghee pour"
      title="Replay pour"
      onClick={() => setReplay((i) => i + 1)}
    >
      <Image className="packshot" src={jar} alt="" unoptimized draggable={false} />
      <Image
        className="fall"
        key={replay}
        src={active ? stream : still}
        alt=""
        unoptimized
        draggable={false}
      />
    </button>
  );
}
