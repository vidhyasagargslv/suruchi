// The two snapshots share a moving surface. The space between their edges
// exposes a gold gradient, thicker at the rounded tips of the pour.
export function gheeWave(width: number, height: number, originX: number) {
  // Leave space for the folds on narrow screens, where the menu is centered.
  const spout = Math.min(0.88, Math.max(0.74, originX / width));
  const depth = Math.min(height * 0.29, width * 0.3);
  const rim = Math.min(34, width * 0.055, height * 0.04);
  const incoming: string[] = [];
  const outgoing: string[] = [];

  // Keep the same cubic commands in every frame for native path interpolation.
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const swell = Math.sin(Math.PI * t);
    const level = (height + 8) * t - 4;
    const peak = spout + (0.8 - spout) * t;
    const drift = 0.06 * swell;
    function edge(side: number) {
      function point(x: number, lift: number) {
        const lip = side * rim * (0.6 + lift * 0.4);
        const y = level + swell * (depth * lift + lip);
        return `${(x * width).toFixed(1)} ${y.toFixed(1)}`;
      }

      const end = side < 0 ? -4 : height + 4;
      return `path("M ${point(0, -0.85)}
        C ${point(0.1, -0.85)} ${point(0.1, 0.07)} ${point(0.2, 0.07)}
        C ${point(0.29, 0.07)} ${point(0.25, -0.46)} ${point(0.34, -0.46)}
        C ${point(0.43, -0.46)} ${point(0.37 + drift, 0.54)} ${point(0.45 + drift, 0.54)}
        C ${point(0.54 + drift, 0.54)} ${point(peak - 0.2, -0.04)} ${point(peak - 0.13, -0.04)}
        C ${point(peak - 0.04, -0.04)} ${point(peak - 0.11, 1)} ${point(peak, 1)}
        C ${point(peak + 0.1, 1)} ${point(0.92, 0.23)} ${point(1, 0.23)}
        L ${width} ${end} L 0 ${end} Z")`.replace(/\s+/g, " ");
    }
    incoming.push(edge(-0.5));
    outgoing.push(edge(0.5));
  }

  return { incoming, outgoing };
}
