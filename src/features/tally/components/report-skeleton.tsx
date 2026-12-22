import { SkeletonRows } from "@/components/ui/skeleton";
import type { ReportKind } from "../contracts";

function Metric() {
  return (
    <div className="skeleton-metric">
      <span className="skeleton-block" />
      <span className="skeleton-block" />
      <span className="skeleton-block" />
    </div>
  );
}

export function ReportSkeleton({ kind }: { kind: Exclude<ReportKind, "invoice"> }) {
  const overview = kind === "overview";
  const balances = kind === "receivables" || kind === "payables";
  return (
    <div role="status" aria-label={`Loading ${kind}`}>
      {overview ? (
        <div className="cards">
          {[1, 2, 3, 4].map((key) => (
            <div key={key} className="homeBox">
              <Metric />
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="hero">
            <Metric />
            <div className="stats">
              <Metric />
              <Metric />
              <Metric />
            </div>
          </div>
          <div className={balances ? "skeleton-meter" : "skeleton-plot"}>
            <span className="skeleton-block" />
          </div>
        </>
      )}
      <div className={overview ? "homeGrid" : "lower"}>
        <div className="homeBox">
          {overview ? (
            <div className="skeleton-plot">
              <span className="skeleton-block" />
            </div>
          ) : (
            <SkeletonRows count={6} />
          )}
        </div>
        <div className="homeBox">
          <SkeletonRows count={5} />
        </div>
      </div>
    </div>
  );
}
