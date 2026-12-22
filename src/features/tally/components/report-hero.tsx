import type { ReactNode } from "react";

export function ReportHero({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <div className="hero">
      <div>{summary}</div>
      <div className="stats">{children}</div>
    </div>
  );
}
