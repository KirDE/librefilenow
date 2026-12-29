import { extractUrls } from "$lib/home/librebox-controller";

export const PALETTE_RECENT_KEY = "libreget.palette.recent";
export const MAX_RECENT = 5;

export type PaletteEntry = { id: string; label: string; group: string; keywords?: string };

export function parseRecent(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string").slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

export function rememberChoice(recent: string[], id: string): string[] {
  return [id, ...recent.filter((other) => other !== id)].slice(0, MAX_RECENT);
}

/** The link in the search field, when the text is one link and nothing else. */
export function linkInQuery(query: string): string | null {
  const text = query.trim();
  const links = extractUrls(text);
  return links.length === 1 && links[0] === text ? text : null;
}

/** A link short enough for one row: no scheme, no "www.", no trailing slash. */
export function shortLink(link: string, max = 48): string {
  const text = link.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * The rows in the order they are drawn, so the arrow keys follow what is on screen.
 * Without a query, recent choices come first under their own heading and leave their
 * usual group. With one, matches are ranked: recent, then by how the name matches.
 */
export function arrangePalette<T extends PaletteEntry>(items: T[], query: string, recent: string[], recentGroup: string): T[] {
  const words = query.trim().toLowerCase();
  if (!words) {
    const byId = new Map(items.map((item) => [item.id, item]));
    const first = recent.flatMap((id) => {
      const item = byId.get(id);
      return item ? [{ ...item, group: recentGroup }] : [];
    });
    const rest = items.filter((item) => !recent.includes(item.id));
    const groups = [...new Set(rest.map((item) => item.group))];
    return [...first, ...groups.flatMap((group) => rest.filter((item) => item.group === group))];
  }
  const score = (item: T): number | null => {
    const label = item.label.toLowerCase();
    const match = label.startsWith(words) ? 0 : label.includes(words) ? 1 : `${item.group} ${item.keywords ?? ""}`.toLowerCase().includes(words) ? 2 : null;
    return match === null ? null : match + (recent.includes(item.id) ? 0 : 3);
  };
  return items
    .map((item) => ({ item, rank: score(item) }))
    .filter((row): row is { item: T; rank: number } => row.rank !== null)
    .sort((a, b) => a.rank - b.rank)
    .map((row) => row.item);
}
