/** Pinned and recently opened tools: plain lists of tool ids, newest first. */
export type Shelf = { pinned: string[]; recent: string[] };

export const SHELF_KEY = "libreget.tools.shelf";
export const MAX_PINNED = 12;
export const MAX_RECENT = 6;

export const EMPTY_SHELF: Shelf = { pinned: [], recent: [] };

function cleanIds(value: unknown, exists: (id: string) => boolean, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const known = value.filter((id): id is string => typeof id === "string" && exists(id));
  return [...new Set(known)].slice(0, max);
}

/** Reads what was saved; a damaged value or a tool that no longer exists is dropped. */
export function parseShelf(raw: string | null, exists: (id: string) => boolean): Shelf {
  try {
    const value = JSON.parse(raw ?? "null") as Partial<Shelf> | null;
    return { pinned: cleanIds(value?.pinned, exists, MAX_PINNED), recent: cleanIds(value?.recent, exists, MAX_RECENT) };
  } catch {
    return { ...EMPTY_SHELF };
  }
}

/** Pins at the end, so pinned tools keep the order they were pinned in. */
export function togglePin(shelf: Shelf, id: string): Shelf {
  if (shelf.pinned.includes(id)) return { ...shelf, pinned: shelf.pinned.filter((p) => p !== id) };
  return { ...shelf, pinned: [...shelf.pinned, id].slice(-MAX_PINNED) };
}

export function remember(shelf: Shelf, id: string): Shelf {
  return { ...shelf, recent: [id, ...shelf.recent.filter((r) => r !== id)].slice(0, MAX_RECENT) };
}

/** What sits above the index: pinned tools first, then recent ones that are not pinned. */
export function shelfRecents(shelf: Shelf): string[] {
  return shelf.recent.filter((id) => !shelf.pinned.includes(id));
}

export type Box = { left: number; top: number };
export type Arrow = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

/**
 * Next item for an arrow key. Up and down follow the reading order; left and
 * right jump to the closest item of the neighbouring column. Returns -1 when
 * there is nowhere to go.
 */
export function nextIndex(boxes: Box[], from: number, key: Arrow): number {
  if (key === "ArrowDown") return from + 1 < boxes.length ? from + 1 : -1;
  if (key === "ArrowUp") return from - 1;
  const here = boxes[from];
  if (!here) return -1;
  const forward = key === "ArrowRight";
  const ahead = boxes
    .map((box, index) => ({ box, index }))
    .filter(({ box }) => (forward ? box.left > here.left + 8 : box.left < here.left - 8));
  if (ahead.length === 0) return -1;
  const column = forward ? Math.min(...ahead.map((a) => a.box.left)) : Math.max(...ahead.map((a) => a.box.left));
  return ahead
    .filter((a) => Math.abs(a.box.left - column) <= 8)
    .reduce((best, a) => (Math.abs(a.box.top - here.top) < Math.abs(best.box.top - here.top) ? a : best)).index;
}
