import { describe, expect, it } from "vitest";
import {
  DEFAULT_QUERY,
  filterHistory,
  groupByDay,
  platformsIn,
  sortHistory,
  summarizeHistory,
  takeRows,
  type HistoryEntry,
} from "./history";

const now = new Date(2026, 4, 10, 15, 0, 0);
const at = (daysAgo: number, hour = 12) => new Date(2026, 4, 10 - daysAgo, hour).getTime() / 1000;

function entry(id: number, over: Partial<HistoryEntry> = {}): HistoryEntry {
  return {
    id,
    url: `https://example.com/${id}`,
    platform: "youtube",
    title: `Video ${id}`,
    file_path: null,
    file_size_bytes: 100,
    total_bytes: null,
    success: true,
    error: null,
    completed_at: at(0),
    thumbnail_url: null,
    kind: "video",
    ...over,
  };
}

const entries = [
  entry(1, { title: "Canción de otoño", platform: "soundcloud", completed_at: at(3), file_size_bytes: 50 }),
  entry(2, { completed_at: at(0, 14), file_size_bytes: 900 }),
  entry(3, { completed_at: at(1), success: false, error: "403", file_size_bytes: null }),
  entry(4, { completed_at: at(0, 9), file_size_bytes: null, total_bytes: 300 }),
];

describe("download history", () => {
  it("searches by words, ignoring accents, and combines filters", () => {
    expect(filterHistory(entries, { ...DEFAULT_QUERY, text: "otono cancion" }).map((e) => e.id)).toEqual([1]);
    expect(filterHistory(entries, { ...DEFAULT_QUERY, status: "failed" }).map((e) => e.id)).toEqual([3]);
    expect(filterHistory(entries, { ...DEFAULT_QUERY, status: "saved", platform: "youtube" }).map((e) => e.id)).toEqual([2, 4]);
    expect(filterHistory(entries, { ...DEFAULT_QUERY, text: "example.com/2" }).map((e) => e.id)).toEqual([2]);
  });

  it("sorts without touching the original list", () => {
    expect(sortHistory(entries, "newest").map((e) => e.id)).toEqual([2, 4, 3, 1]);
    expect(sortHistory(entries, "oldest").map((e) => e.id)).toEqual([1, 3, 4, 2]);
    expect(sortHistory(entries, "largest").map((e) => e.id)).toEqual([2, 4, 1, 3]);
    expect(sortHistory(entries, "name")[0].id).toBe(1);
    expect(entries.map((e) => e.id)).toEqual([1, 2, 3, 4]);
  });

  it("groups by local day", () => {
    const groups = groupByDay(sortHistory(entries, "newest"), "newest", now);
    expect(groups.map((g) => [g.day, g.entries.length])).toEqual([["today", 2], ["yesterday", 1], ["date", 1]]);
    expect(groupByDay(entries, "largest", now)).toHaveLength(1);
    expect(groupByDay([], "largest", now)).toEqual([]);
  });

  it("limits rows across groups", () => {
    const groups = groupByDay(sortHistory(entries, "newest"), "newest", now);
    expect(takeRows(groups, 3).map((g) => g.entries.length)).toEqual([2, 1]);
    expect(takeRows(groups, 1).map((g) => g.entries.length)).toEqual([1]);
    expect(takeRows(groups, 99)).toEqual(groups);
  });

  it("counts saved files, size and platforms, and leaves failures out", () => {
    expect(summarizeHistory(entries)).toEqual({
      files: 3,
      bytes: 1250,
      failed: 1,
      platforms: [
        { platform: "youtube", files: 2, bytes: 1200 },
        { platform: "soundcloud", files: 1, bytes: 50 },
      ],
    });
    expect(platformsIn(entries)).toEqual(["soundcloud", "youtube"]);
  });
});
