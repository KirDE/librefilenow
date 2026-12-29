import type { SpeedPoint } from "$lib/stores/download-store.svelte";

const MIN_SPAN_MS = 10_000;

/** Path of the speed over time in a `width` by `height` box, newest point at the right edge. */
export function speedPath(points: SpeedPoint[], width: number, height: number): string {
  if (points.length < 2) return "";
  const end = points[points.length - 1].t;
  const span = Math.max(MIN_SPAN_MS, end - points[0].t);
  const top = Math.max(1, ...points.map((p) => p.bps));
  return points
    .map((p, i) => {
      const x = width - ((end - p.t) / span) * width;
      const y = height - (Math.max(0, p.bps) / top) * height;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join("");
}
