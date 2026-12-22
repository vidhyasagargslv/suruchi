const tints = [
  ["var(--accent-soft)", "var(--accent-ink)"],
  ["var(--positive-soft)", "var(--positive)"],
  ["var(--violet-soft)", "var(--violet)"],
  ["var(--info-soft)", "var(--info)"],
  ["var(--negative-soft)", "var(--negative)"],
];
export function Avatar({ name, index }: { name: string; index?: number }) {
  if (index === undefined) {
    return (
      <span className="avatar" aria-hidden="true">
        {Array.from(name)[0]?.toUpperCase()}
      </span>
    );
  }
  const [background, color] = tints[index % tints.length];
  return (
    <span aria-hidden="true" className="avatar" style={{ background, color }}>
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
