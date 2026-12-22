"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { RowSkeleton } from "./skeleton";

export type Continuation = {
  hasNextPage: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: (options: { cancelRefetch: boolean }) => unknown;
};

function ScrollTrigger({ load, retry = false }: { load: () => void; retry?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!ref.current || retry || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) load();
      },
      { rootMargin: "0px 0px 240px" },
    );
    const target = ref.current;
    target.dataset.automatic = "true";
    observer.observe(target);
    return () => {
      observer.disconnect();
      delete target.dataset.automatic;
    };
  }, [load, retry]);
  return (
    <button ref={ref} className="scroll-trigger" onClick={load}>
      {retry ? "Retry loading more" : "Load more"}
    </button>
  );
}

export function MoreRows({ query }: { query: Continuation }) {
  if (query.isFetchingNextPage) return <RowSkeleton label="Loading more rows" />;
  if (!query.hasNextPage || query.isFetching) return null;
  return (
    <ScrollTrigger
      retry={query.isFetchNextPageError}
      load={() => query.fetchNextPage({ cancelRefetch: false })}
    />
  );
}

// Ranking matches have already been collected to compute the filtered totals.
export function LocalRows<T>({ rows, render }: { rows: T[]; render: (row: T, index: number) => ReactNode }) {
  const [limit, setLimit] = useState(20);
  return (
    <>
      {rows.slice(0, limit).map((row, i) => render(row, i))}
      {limit < rows.length && <ScrollTrigger load={() => setLimit(limit + 20)} />}
    </>
  );
}
