import { describe, expect, it } from "vitest";
import { aggregateProgress, homeScene } from "./scene";
import type { LibreState } from "./librebox-controller";

const glyphFor = (p: string) => p;
const idle: LibreState = { kind: "idle" };
const run = (percent: number, extra = {}) => ({ status: "downloading", percent, platform: "vimeo", ...extra });

describe("aggregateProgress", () => {
  it("is zero with nothing running", () => {
    expect(aggregateProgress([])).toBe(0);
    expect(aggregateProgress([{ status: "paused", percent: 90 }])).toBe(0);
  });

  it("weights by size when every size is known", () => {
    const items = [
      run(100, { downloadedBytes: 10, totalBytes: 10 }),
      run(0, { downloadedBytes: 0, totalBytes: 990 }),
    ];
    expect(aggregateProgress(items)).toBeCloseTo(0.01);
  });

  it("falls back to the mean percent when a size is missing", () => {
    expect(aggregateProgress([run(20, { downloadedBytes: 1, totalBytes: null }), run(60)])).toBeCloseTo(0.4);
  });
});

describe("homeScene", () => {
  it("rests on the arrow", () => {
    expect(homeScene({ state: idle, items: [], justFinished: null, glyphFor }).kind).toBe("idle");
  });

  it("fills the platform of the first running download with the real progress", () => {
    const scene = homeScene({ state: idle, items: [{ status: "queued", percent: 0, platform: "x" }, run(50)], justFinished: null, glyphFor });
    expect(scene).toEqual({ kind: "fill", glyph: "vimeo", progress: 0.5 });
  });

  it("prints a finished file over the queue, and the link in hand over both", () => {
    expect(homeScene({ state: idle, items: [run(50)], justFinished: "reddit", glyphFor })).toEqual({ kind: "done", glyph: "reddit", progress: 1 });
    const detected: LibreState = {
      kind: "detected",
      info: { platform: "youtube", supported: true, content_id: null, content_type: "video" },
    };
    expect(homeScene({ state: detected, items: [run(50)], justFinished: "reddit", glyphFor })).toEqual({ kind: "shape", glyph: "youtube", progress: 0 });
  });
});
