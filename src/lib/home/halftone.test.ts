import { describe, expect, it } from "vitest";
import {
  buildLattice,
  coverageAt,
  fillAt,
  MAX_DOTS,
  pitchFor,
  printScene,
  radiusFor,
  rippleDelays,
  stepRadii,
  visibleDots,
  type GlyphMask,
  type HalftoneScene,
  type Lattice,
} from "./halftone";

const SOLID: GlyphMask = { size: 8, data: new Uint8Array(64).fill(255) };
const BOX = { x: 100, y: 100, width: 200, height: 200 };

function print(scene: HalftoneScene, structure: Lattice, action: Lattice) {
  const a = new Float32Array(structure.count);
  const b = new Float32Array(action.count);
  printScene(scene, SOLID, BOX, structure, action, a, b);
  return { a, b };
}

describe("halftone lattices", () => {
  it("prints at most 6,000 dots at any window size", () => {
    for (const [w, h] of [[390, 700], [800, 560], [1100, 720], [1920, 1080], [3840, 2160]]) {
      const area = { x: 0, y: 0, width: w, height: h };
      const pitch = pitchFor(w, h);
      const structure = buildLattice(area, pitch, Math.PI / 4, MAX_DOTS);
      const action = buildLattice(area, pitch, 0.26, MAX_DOTS);
      const side = Math.min(w, h) * 0.75;
      const a = new Float32Array(structure.count);
      const b = new Float32Array(action.count);
      const box = { x: w - side, y: 0, width: side, height: side };
      printScene({ kind: "done", glyph: "g", progress: 1 }, SOLID, box, structure, action, a, b);
      expect(visibleDots(a) + visibleDots(b)).toBeLessThanOrEqual(6000);
      expect(visibleDots(b)).toBeGreaterThan(100);
    }
  });

  it("keeps every dot inside the rectangle", () => {
    const l = buildLattice({ x: 10, y: 20, width: 90, height: 60 }, 9, 0.4, 1000);
    for (let i = 0; i < l.count; i++) {
      expect(l.x[i]).toBeGreaterThanOrEqual(10);
      expect(l.x[i]).toBeLessThanOrEqual(100);
      expect(l.y[i]).toBeGreaterThanOrEqual(20);
      expect(l.y[i]).toBeLessThanOrEqual(80);
    }
  });
});

describe("halftone tones", () => {
  it("samples coverage inside the box and nothing far outside", () => {
    expect(coverageAt(SOLID, BOX, 200, 200)).toBeCloseTo(1);
    expect(coverageAt(SOLID, BOX, 20, 20)).toBe(0);
  });

  it("maps density to dot area", () => {
    expect(radiusFor(0, 10)).toBe(0);
    expect(radiusFor(0.25, 10)).toBeCloseTo(radiusFor(1, 10) / 2);
    expect(radiusFor(4, 10)).toBe(radiusFor(1, 10));
  });

  it("fills from the bottom up", () => {
    expect(fillAt(0.95, 0.3)).toBe(1);
    expect(fillAt(0.2, 0.3)).toBe(0);
    expect(fillAt(0, 1)).toBe(1);
    expect(fillAt(1, 0)).toBe(0);
  });
});

describe("halftone scenes", () => {
  const area = { x: 0, y: 0, width: 400, height: 400 };
  const structure = buildLattice(area, 10, Math.PI / 4, MAX_DOTS);
  const action = buildLattice(area, 10, 0.26, MAX_DOTS);

  it("uses only the structure ink until something downloads", () => {
    for (const kind of ["idle", "shape"] as const) {
      const { a, b } = print({ kind, glyph: "g", progress: 0 }, structure, action);
      expect(visibleDots(a)).toBeGreaterThan(200);
      expect(visibleDots(b)).toBe(0);
    }
  });

  it("prints more action ink as progress grows, and all of it when done", () => {
    const at = (progress: number) => visibleDots(print({ kind: "fill", glyph: "g", progress }, structure, action).b);
    expect(at(0)).toBe(0);
    expect(at(0.3)).toBeGreaterThan(0);
    expect(at(0.7)).toBeGreaterThan(at(0.3));
    const done = visibleDots(print({ kind: "done", glyph: "g", progress: 1 }, structure, action).b);
    expect(done).toBeGreaterThanOrEqual(at(0.7));
  });
});

describe("halftone motion", () => {
  it("starts at the origin and settles exactly on the target", () => {
    const lattice = buildLattice({ x: 0, y: 0, width: 100, height: 100 }, 10, 0, 1000);
    const delays = rippleDelays(lattice, { x: 0, y: 0 }, 300, 140);
    const from = new Float32Array(lattice.count).fill(1);
    const to = new Float32Array(lattice.count).fill(5);
    const out = new Float32Array(lattice.count);
    expect(stepRadii(from, to, delays, 0, 400, out)).toBe(false);
    expect(Math.max(...out)).toBe(1);
    stepRadii(from, to, delays, 250, 400, out);
    let near = 0;
    let far = 0;
    for (let i = 0; i < lattice.count; i++) {
      if (delays[i] < delays[near]) near = i;
      if (delays[i] > delays[far]) far = i;
    }
    expect(out[near]).toBeGreaterThan(out[far]);
    expect(stepRadii(from, to, delays, 700, 400, out)).toBe(true);
    expect([...out].every((r) => r === 5)).toBe(true);
  });
});
