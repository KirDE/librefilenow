/**
 * The two-ink halftone behind Home.
 *
 * Dots sit on fixed lattices and never travel: a picture is only a set of dot
 * sizes, so any scene can turn into any other by swelling and shrinking dots.
 * Ink one draws the shape, ink two (the action colour) rises through it with
 * the real progress of the queue. This module is plain maths; the canvas and
 * the animation loop live in HalftoneField.svelte.
 */

export type Rect = { x: number; y: number; width: number; height: number };

/** Coverage of a glyph, one byte per cell, row by row. */
export type GlyphMask = { size: number; data: Uint8Array };

export type HalftoneScene = {
  /** idle: the arrow. shape: a platform. fill: a platform being printed. done: fully printed. */
  kind: "idle" | "shape" | "fill" | "done";
  glyph: string;
  /** 0..1, only read by `fill`. */
  progress: number;
};

export type Lattice = { pitch: number; count: number; x: Float32Array; y: Float32Array };

/** Per lattice. Most of the second one stays blank, so a full print is under 6,000 dots. */
export const MAX_DOTS = 4600;
const MIN_PITCH = 8;
/** Below this radius a dot is not worth printing. */
export const MIN_RADIUS = 0.35;
const FULL_RADIUS = 0.66;

export function pitchFor(width: number, height: number, budget = MAX_DOTS): number {
  return Math.max(MIN_PITCH, Math.sqrt((width * height) / budget));
}

/** Points of a square grid turned by `angle` (radians) that fall inside the rectangle. */
export function buildLattice(area: Rect, pitch: number, angle: number, max: number): Lattice {
  const { x: left, y: top, width, height } = area;
  const cx = left + width / 2;
  const cy = top + height / 2;
  const reach = Math.ceil(Math.hypot(width, height) / 2 / pitch);
  const cos = Math.cos(angle) * pitch;
  const sin = Math.sin(angle) * pitch;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let row = -reach; row <= reach && xs.length < max; row++) {
    for (let col = -reach; col <= reach && xs.length < max; col++) {
      const x = cx + col * cos - row * sin;
      const y = cy + col * sin + row * cos;
      if (x < left || y < top || x > left + width || y > top + height) continue;
      xs.push(x);
      ys.push(y);
    }
  }
  return { pitch, count: xs.length, x: Float32Array.from(xs), y: Float32Array.from(ys) };
}

/** Bilinear coverage (0..1) of the mask stretched over `box`. */
export function coverageAt(mask: GlyphMask, box: Rect, x: number, y: number): number {
  const u = ((x - box.x) / box.width) * mask.size - 0.5;
  const v = ((y - box.y) / box.height) * mask.size - 0.5;
  if (u < -1 || v < -1 || u > mask.size || v > mask.size) return 0;
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const at = (cx: number, cy: number) =>
    cx < 0 || cy < 0 || cx >= mask.size || cy >= mask.size ? 0 : mask.data[cy * mask.size + cx];
  const fx = u - x0;
  const fy = v - y0;
  const upper = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
  const lower = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
  return (upper * (1 - fy) + lower * fy) / 255;
}

/** Ink density (0..1) to dot radius: density is area, so radius goes with its root. */
export function radiusFor(density: number, pitch: number): number {
  return density <= 0 ? 0 : pitch * FULL_RADIUS * Math.sqrt(Math.min(1, density));
}

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

/**
 * How much of the shape is printed at height `v` (0 top, 1 bottom) for a given
 * progress. The edge is a soft band, the way a screen fades between two tones.
 */
export function fillAt(v: number, progress: number): number {
  if (progress <= 0) return 0;
  if (progress >= 1) return 1;
  const band = 0.16;
  const edge = (1 + band) * (1 - progress);
  return clamp01((v - edge + band) / band);
}

/** Dot sizes of both inks for a scene. Writes into the given arrays. */
export function printScene(
  scene: HalftoneScene,
  mask: GlyphMask,
  box: Rect,
  structure: Lattice,
  action: Lattice,
  outStructure: Float32Array,
  outAction: Float32Array,
): void {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const spread = Math.max(box.width, box.height) * (scene.kind === "shape" ? 0.72 : 0.86);

  const filled = (v: number) =>
    scene.kind === "done" ? 1 : scene.kind === "fill" ? fillAt(v, scene.progress) : 0;

  for (let i = 0; i < structure.count; i++) {
    const x = structure.x[i];
    const y = structure.y[i];
    const u = (x - box.x) / box.width;
    const v = (y - box.y) / box.height;
    const cover = coverageAt(mask, box, x, y);
    // The arrow gets heavier towards its tip; platforms are lit from the top left.
    const tone = scene.kind === "idle" ? 0.24 + 0.76 * clamp01(v) : 0.5 + 0.5 * clamp01((u + v) / 2 + 0.1);
    const halo = 1 - Math.hypot(x - cx, y - cy) / spread;
    const paper = halo <= 0 ? 0 : 0.055 * halo;
    const shape = cover * tone * (1 - 0.94 * filled(v));
    outStructure[i] = radiusFor(Math.max(shape, paper), structure.pitch);
  }
  for (let i = 0; i < action.count; i++) {
    const v = (action.y[i] - box.y) / box.height;
    const amount = filled(v);
    outAction[i] = amount === 0 ? 0 : radiusFor(coverageAt(mask, box, action.x[i], action.y[i]) * amount * 0.96, action.pitch);
  }
}

/** Per-dot delay (ms): the change spreads outwards from a point like ink into paper. */
export function rippleDelays(lattice: Lattice, from: { x: number; y: number }, span: number, reach: number): Float32Array {
  const out = new Float32Array(lattice.count);
  for (let i = 0; i < lattice.count; i++) {
    const distance = Math.hypot(lattice.x[i] - from.x, lattice.y[i] - from.y);
    out[i] = Math.min(1, distance / reach) * span;
  }
  return out;
}

export function easeOut(t: number): number {
  const k = 1 - clamp01(t);
  return 1 - k * k * k;
}

/** Moves every radius along its own delayed ease. Returns true when nothing is left to move. */
export function stepRadii(
  from: Float32Array,
  to: Float32Array,
  delays: Float32Array,
  elapsed: number,
  duration: number,
  out: Float32Array,
): boolean {
  let settled = true;
  for (let i = 0; i < to.length; i++) {
    const t = (elapsed - delays[i]) / duration;
    if (t < 1) settled = false;
    out[i] = t <= 0 ? from[i] : t >= 1 ? to[i] : from[i] + (to[i] - from[i]) * easeOut(t);
  }
  return settled;
}

export function visibleDots(radii: Float32Array): number {
  let n = 0;
  for (const r of radii) if (r >= MIN_RADIUS) n++;
  return n;
}
