import { describe, expect, it } from "vitest";
import { relativeTime } from "./relative-time";

describe("relativeTime", () => {
  const now = Date.UTC(2026, 4, 10, 12);
  it("uses the largest unit that fits, in the given language", () => {
    expect(relativeTime(now - 5_000, "en", now)).toBe("now");
    expect(relativeTime(now - 5 * 60_000, "en", now)).toBe("5 minutes ago");
    expect(relativeTime(now - 26 * 3_600_000, "en", now)).toBe("yesterday");
    expect(relativeTime(now - 3 * 3_600_000, "es", now)).toBe("hace 3 horas");
  });
});
