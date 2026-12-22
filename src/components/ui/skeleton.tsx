export function SkeletonRows({ count }: { count: number }) {
  return Array.from({ length: count }, (_, index) => (
    <div className="skeleton-row" key={index}>
      <span className="skeleton-block" />
      <span className="skeleton-block" />
    </div>
  ));
}

export function RowSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label}>
      <SkeletonRows count={4} />
    </div>
  );
}
