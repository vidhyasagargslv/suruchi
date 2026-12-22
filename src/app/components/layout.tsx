import type { ReactNode } from "react";
import { MotionProvider } from "@/components/motion/motion-provider";

export default function ComponentLayout({ children }: { children: ReactNode }) {
  return <MotionProvider>{children}</MotionProvider>;
}
