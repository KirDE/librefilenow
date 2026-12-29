import { toolById } from "$lib/tools/catalog";
import { SHELF_KEY, parseShelf, remember, togglePin, type Shelf } from "$lib/tools/shelf";

const exists = (id: string) => toolById(id) !== undefined;

function read(): Shelf {
  try {
    return parseShelf(localStorage.getItem(SHELF_KEY), exists);
  } catch {
    return parseShelf(null, exists);
  }
}

let shelf = $state<Shelf>(read());

function save(next: Shelf) {
  shelf = next;
  try {
    localStorage.setItem(SHELF_KEY, JSON.stringify(next));
  } catch {
    /* Private storage can be full or blocked; the list still works until restart. */
  }
}

export const getShelf = (): Shelf => shelf;
export const isPinned = (id: string): boolean => shelf.pinned.includes(id);
export const pinTool = (id: string): void => save(togglePin(shelf, id));
export const rememberTool = (id: string): void => save(remember(shelf, id));
