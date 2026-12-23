// The dark surface sits above the liquid and the light surface below it.
// Their shared curve leaves a thicker ribbon of gold at the tips of the pour.
export function gheeWave(width: number, height: number, originX: number, theme: "dark" | "light") {
  const spout = Math.min(0.86, Math.max(0.74, originX / width));
  const depth = Math.min(height * 0.22, width * 0.33);
  const rim = Math.min(42, width * 0.065, height * 0.055);
  const above: string[] = [];
  const below: string[] = [];

  // Keep the same cubic commands in every frame for native path interpolation.
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    // Flatten at the viewport edges. The smaller fold trails the main pour.
    const swell = 4 * t * (1 - t);
    const level = (height + 8) * t - 4;
    const peak = spout - 0.026 * swell;
    const fold = 0.41 + 0.052 * t;
    const shoulder = peak - 0.135;
    const trail = 0.25 + 0.36 * t;

    function edge(side: -1 | 1) {
      function point(x: number, lift: number) {
        const lip = side * rim * (0.55 + lift * 0.45) / 2;
        const y = level + swell * (depth * lift + lip);
        return `${(x * width).toFixed(1)} ${y.toFixed(1)}`;
      }

      const end = side < 0 ? -4 : height + 4;
      return `path("M ${point(0, -0.16)}
        C ${point(0.075, -0.16)} ${point(0.08, -0.67)} ${point(0.195, -0.67)}
        C ${point(0.34, -0.67)} ${point(fold - 0.105, trail)} ${point(fold, trail)}
        C ${point(fold + 0.075, trail)} ${point(shoulder - 0.08, -0.23)} ${point(shoulder, -0.23)}
        C ${point(peak - 0.035, -0.23)} ${point(peak - 0.095, 1)} ${point(peak, 1)}
        C ${point(peak + 0.105, 1)} ${point(0.9, -0.35)} ${point(1, -0.35)}
        L ${width} ${end} L 0 ${end} Z")`.replace(/\s+/g, " ");
    }
    above.push(edge(-1));
    below.push(edge(1));
  }
  return theme === "dark"
    ? { incoming: above, outgoing: below }
    : { incoming: below.reverse(), outgoing: above.reverse() };
}
