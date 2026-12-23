"use client";

import { watchSkeleton } from "@/components/motion/skeleton-reveal";
export function SkeletonRows({ count, avatar = false }: { count: number; avatar?: boolean }) {
  return Array.from({ length: count }, (_, index) => (
    <div className="skeleton-row" key={index} aria-hidden="true">
      {avatar && <span className="skeleton-block skeleton-avatar" />}
      <span className="skeleton-block skeleton-label" />
      <span className="skeleton-block" />
    </div>
  ));
}

export function RowSkeleton({ label, count = 4, avatar = false }: {
  label: string;
  count?: number;
  avatar?: boolean;
}) {
  return (
    <div ref={watchSkeleton} data-skeleton="" role="status" aria-label={label}>
      <SkeletonRows count={count} avatar={avatar} />
    </div>
  );
}
