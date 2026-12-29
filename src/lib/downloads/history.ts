import type { QueueKind } from "$lib/stores/download-store.svelte";

export type HistoryEntry = {
  id: number;
  url: string;
  platform: string;
  title: string;
  file_path: string | null;
  file_size_bytes: number | null;
  total_bytes: number | null;
  success: boolean;
  error: string | null;
  /** Unix seconds. */
  completed_at: number;
  thumbnail_url: string | null;
  kind: QueueKind | null;
};

export type HistoryStatus = "all" | "saved" | "failed";
export type HistorySort = "newest" | "oldest" | "largest" | "name";
export type HistoryQuery = { text: string; platform: string; status: HistoryStatus; sort: HistorySort };
export type HistoryGroup = { key: string; day: "today" | "yesterday" | "date" | "none"; at: number; entries: HistoryEntry[] };

export const ALL_PLATFORMS = "all";
export const DEFAULT_QUERY: HistoryQuery = { text: "", platform: ALL_PLATFORMS, status: "all", sort: "newest" };

export function entryBytes(entry: HistoryEntry): number {
  return entry.success ? (entry.file_size_bytes ?? entry.total_bytes ?? 0) : 0;
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Every word must appear in the title, link, file path or platform, accents ignored. */
export function filterHistory(entries: HistoryEntry[], query: HistoryQuery): HistoryEntry[] {
  const words = plain(query.text).split(/\s+/).filter(Boolean);
  return entries.filter((e) => {
    if (query.platform !== ALL_PLATFORMS && e.platform !== query.platform) return false;
    if (query.status === "saved" && !e.success) return false;
    if (query.status === "failed" && e.success) return false;
    if (words.length === 0) return true;
    const text = plain(`${e.title} ${e.url} ${e.file_path ?? ""} ${e.platform}`);
    return words.every((w) => text.includes(w));
  });
}

export function sortHistory(entries: HistoryEntry[], sort: HistorySort): HistoryEntry[] {
  const newest = (a: HistoryEntry, b: HistoryEntry) => b.completed_at - a.completed_at || b.id - a.id;
  const by: Record<HistorySort, (a: HistoryEntry, b: HistoryEntry) => number> = {
    newest,
    oldest: (a, b) => -newest(a, b),
    largest: (a, b) => entryBytes(b) - entryBytes(a) || newest(a, b),
    name: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: "base" }) || newest(a, b),
  };
  return [...entries].sort(by[sort]);
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

/** Days in the order the entries come in. Only sorts by time make sense to group. */
export function groupByDay(entries: HistoryEntry[], sort: HistorySort, now = new Date()): HistoryGroup[] {
  if (sort === "largest" || sort === "name") {
    return entries.length ? [{ key: "all", day: "none", at: 0, entries }] : [];
  }
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const groups: HistoryGroup[] = [];
  for (const entry of entries) {
    const key = dayKey(new Date(entry.completed_at * 1000));
    let group = groups.at(-1);
    if (group?.key !== key) {
      const day = key === today ? "today" : key === yesterday ? "yesterday" : "date";
      groups.push((group = { key, day, at: entry.completed_at * 1000, entries: [] }));
    }
    group.entries.push(entry);
  }
  return groups;
}

/** Keeps only the first `limit` rows, so long histories render in steps. */
export function takeRows(groups: HistoryGroup[], limit: number): HistoryGroup[] {
  const out: HistoryGroup[] = [];
  let left = limit;
  for (const group of groups) {
    if (left <= 0) break;
    out.push(group.entries.length <= left ? group : { ...group, entries: group.entries.slice(0, left) });
    left -= group.entries.length;
  }
  return out;
}

export type PlatformTotal = { platform: string; files: number; bytes: number };

export function summarizeHistory(entries: HistoryEntry[]) {
  const totals = new Map<string, PlatformTotal>();
  let files = 0;
  let bytes = 0;
  let failed = 0;
  for (const e of entries) {
    if (!e.success) {
      failed++;
      continue;
    }
    const size = entryBytes(e);
    files++;
    bytes += size;
    const total = totals.get(e.platform) ?? { platform: e.platform, files: 0, bytes: 0 };
    total.files++;
    total.bytes += size;
    totals.set(e.platform, total);
  }
  return {
    files,
    bytes,
    failed,
    platforms: [...totals.values()].sort((a, b) => b.files - a.files || b.bytes - a.bytes),
  };
}

export function platformsIn(entries: HistoryEntry[]): string[] {
  return [...new Set(entries.map((e) => e.platform))].sort();
}
