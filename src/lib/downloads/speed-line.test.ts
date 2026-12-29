import { describe, expect, it } from "vitest";
import { speedPath } from "./speed-line";

describe("speedPath", () => {
  it("draws nothing until there are two points", () => {
    expect(speedPath([], 60, 10)).toBe("");
    expect(speedPath([{ t: 0, bps: 5 }], 60, 10)).toBe("");
  });

  it("puts the newest point at the right edge and the fastest at the top", () => {
    const path = speedPath([{ t: 0, bps: 0 }, { t: 10_000, bps: 50 }, { t: 20_000, bps: 100 }], 60, 10);
    expect(path).toBe("M0.0 10.0L30.0 5.0L60.0 0.0");
  });

  it("grows from the right while the download is young", () => {
    expect(speedPath([{ t: 0, bps: 10 }, { t: 1000, bps: 10 }], 60, 10)).toBe("M54.0 0.0L60.0 0.0");
  });
});
