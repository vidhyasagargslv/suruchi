export function Brand({ className = "brand" }: { className?: string }) {
  return (
    <div className={className}>
      <svg aria-hidden viewBox="0 0 38 44">
        <path fill="#e99c16" d="M19 1C16 10 2 18 2 27a17 17 0 0 0 34 0C36 18 23 10 19 1" />
        <path fill="#ffcc52" d="M19 1Q30 22 6 38C-7 23 14 13 19 1" />
        <path d="M8 29Q18 30 27 18Q28 36 14 36Q11 35 8 29" fill="#fff9df" />
      </svg>
      Suruchi
    </div>
  );
}
