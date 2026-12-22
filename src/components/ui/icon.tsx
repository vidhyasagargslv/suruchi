const icons = {
  in: "M12 2v11m-5-5 5 5 5-5 M5 11H4l-2 5v5h20v-5l-2-5h-1 M2 16h6l2 2h4l2-2h6",
  out: "M13 6H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6 M2 11h9 M6 16h3 M15 9l7-7m-6 0h6v6",
  sales: "M3 20V4m0 16h18M6 15l5-6 4 3 6-8m-6 0h6v6",
  buy: "M2 3h3l3 13h11l3-10H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0m10 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
  down: "M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5",
  date: "M3 5h18v16H3zM7 3v4m10-4v4M3 10h18",
  next: "M9 6l6 6-6 6",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  copy: "M8 8h12v13H8zM4 16V3h12",
  close: "M6 6l12 12M6 18 18 6",
  file: "M5 3h10l4 4v14H5zM9 11h6m-6 4h6",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
};
export const iconNames = Object.keys(icons).filter((key): key is keyof typeof icons =>
  Object.hasOwn(icons, key),
);

export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <path d={icons[name]} />
    </svg>
  );
}
