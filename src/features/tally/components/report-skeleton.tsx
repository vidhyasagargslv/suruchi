"use client";

import { watchSkeleton } from "@/components/motion/skeleton-reveal";
import { SkeletonRows } from "@/components/ui/skeleton";
import { reports, type Screen } from "../reports";

function Block({ width, height = 12 }: { width: string; height?: number | string }) {
  return <span className="skeleton-block" style={{ width, height }} />;
}

function Heading({ tools = false }: { tools?: boolean }) {
  return (
    <div className="line skeleton-heading">
      <Block width="34%" height={17} />
      <Block width={tools ? "42%" : "22%"} height={tools ? 32 : 12} />
    </div>
  );
}

function Hero() {
  return (
    <div className="hero">
      <div className="skeleton-metric">
        <Block width="32%" />
        <Block width="76%" height="clamp(34px, 3.55vw, 62px)" />
        <Block width="52%" />
      </div>
      <div className="stats">
        {["60%", "80%", "48%"].map((width) => (
          <div className="stat skeleton-metric" key={width}>
            <Block width="64%" />
            <Block width={width} height="clamp(15px, 1.62vw, 32px)" />
            <Block width="72%" height={10} />
          </div>
        ))}
      </div>
    </div>
  );
}

const bars = [32, 51, 42, 65, 48, 74, 62, 54, 81, 66, 85, 58, 72, 93, 76, 55, 64, 86];

function Chart({ paired = false }: { paired?: boolean }) {
  return (
    <>
      <div className={paired ? "plot skeleton-bars" : "chart skeleton-bars"}>
        {bars.map((height, index) => (
          <span key={height}>
            <Block width="100%" height={height + "%"} />
            {paired && <Block width="100%" height={bars[(index + 3) % bars.length] * 0.72 + "%"} />}
          </span>
        ))}
      </div>
      <div className="line axis">
        <Block width="10%" height={10} />
        <Block width="10%" height={10} />
      </div>
    </>
  );
}

export function ComparisonSkeleton() {
  return (
    <section className="homeBox" ref={watchSkeleton} data-skeleton="" role="status" aria-label="Loading comparison">
      <Heading />
      <div className="compare">
        <Block width="25%" height={42} />
        <Block width="25%" height={42} />
      </div>
      <Chart paired />
    </section>
  );
}

export function LargestSkeleton() {
  return (
    <section className="homeBox" ref={watchSkeleton} data-skeleton="" role="status" aria-label="Loading largest balances">
      <Heading />
      <div className="switch"><Block width="100%" height={30} /></div>
      <SkeletonRows count={5} avatar />
    </section>
  );
}

function OverviewSkeleton() {
  return (
    <>
      <div className="cards">
        {["71%", "82%", "62%", "55%"].map((width) => (
          <div key={width} className="card skeleton-card">
            <Block width="46%" height={15} />
            <Block width={width} height="clamp(18px, 12cqi, 28px)" />
            <Block width="54%" />
            <Block width="36%" />
          </div>
        ))}
      </div>
      <div className="homeGrid">
        <ComparisonSkeleton />
        <LargestSkeleton />
      </div>
    </>
  );
}

export function BalanceRowsSkeleton() {
  return (
    <div ref={watchSkeleton} data-skeleton="" role="status" aria-label="Loading balances">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="row skeleton-party" aria-hidden="true">
          <Block width={i % 2 ? "68%" : "82%"} />
          <Block width="38%" />
          <Block width="72%" />
          <Block width="66%" />
          <Block width="100%" />
        </div>
      ))}
    </div>
  );
}

export function BillSkeleton() {
  return (
    <div className="box" ref={watchSkeleton} data-skeleton="" role="status" aria-label="Loading bill details">
      <SkeletonRows count={1} avatar />
      <div className="skeleton-metric">
        <Block width="46%" />
        <Block width="74%" height={26} />
        <Block width="40%" />
      </div>
      <SkeletonRows count={3} />
    </div>
  );
}

function BalanceSkeleton() {
  return (
    <>
      <div className="meter"><span className="skeleton-block skeleton-aging" /></div>
      <div className="legend">
        {Array.from({ length: 5 }, (_, i) => <span className="skeleton-block" key={i} />)}
      </div>
      <div className="lower">
        <div>
          <Heading tools />
          <div className="list">
            <Block width="100%" height={34} />
            <BalanceRowsSkeleton />
          </div>
        </div>
        <div className="panel"><Heading /><BillSkeleton /></div>
      </div>
    </>
  );
}

export function RankingSkeleton({ buying }: { buying: boolean }) {
  return buying ? (
    <div id="purchasePair" ref={watchSkeleton} data-skeleton="" role="status" aria-label="Loading purchase breakdown">
      <article>
        <div className="top"><Block width="35%" height={17} /><Block width="44%" height={32} /></div>
        <div className="mix">
          <div className="ring skeleton-ring" />
          <div><SkeletonRows count={5} /></div>
        </div>
      </article>
      <article>
        <div className="top"><Block width="42%" height={17} /><Block width="23%" /></div>
        <SkeletonRows count={5} avatar />
      </article>
    </div>
  ) : (
    <div className="lower report" ref={watchSkeleton} data-skeleton="" role="status" aria-label="Loading sales breakdown">
      <div><Heading tools /><SkeletonRows count={5} /></div>
      <div className="panel ranking"><Heading /><SkeletonRows count={5} avatar /></div>
    </div>
  );
}

export function ReportSkeleton({ kind, bodyOnly = false }: { kind: Screen; bodyOnly?: boolean }) {
  const balances = kind === "receivables" || kind === "payables";
  return (
    <div className="report-skeleton" ref={watchSkeleton} data-skeleton={bodyOnly ? "" : kind} role="status" aria-label={`Loading ${reports[kind].title}`}>
      {!bodyOnly && (
        <div className="line title">
          <h1>{reports[kind].title}</h1>
          <div className="flex">
            <Block width={balances ? "112px" : "142px"} height={32} />
            <span className="skeleton-block hide" style={{ width: 96, height: 34 }} />
          </div>
        </div>
      )}
      <div aria-hidden="true">
        {kind === "overview" ? <OverviewSkeleton /> : (
          <>
            <Hero />
            {balances ? <BalanceSkeleton /> : (
              <>
                <div className="skeleton-trend"><Heading /><Chart /></div>
                <RankingSkeleton buying={kind === "purchases"} />
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
