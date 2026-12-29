import { describe, expect, it } from "vitest";
import { MAX_RECENT, nextIndex, parseShelf, remember, shelfRecents, togglePin, type Shelf } from "./shelf";

const known = (id: string) => id !== "gone";
const shelf = (pinned: string[], recent: string[] = []): Shelf => ({ pinned, recent });

describe("tool shelf", () => {
  it("drops damaged data, repeats and tools that no longer exist", () => {
    expect(parseShelf(null, known)).toEqual(shelf([]));
    expect(parseShelf("{oops", known)).toEqual(shelf([]));
    expect(parseShelf('{"pinned":"a"}', known)).toEqual(shelf([]));
    expect(parseShelf('{"pinned":["a","gone","a",3],"recent":["b"]}', known)).toEqual(shelf(["a"], ["b"]));
  });

  it("pins in order and unpins", () => {
    const pinned = togglePin(togglePin(shelf([]), "a"), "b");
    expect(pinned.pinned).toEqual(["a", "b"]);
    expect(togglePin(pinned, "a").pinned).toEqual(["b"]);
  });

  it("keeps the newest tools first without repeats", () => {
    let s = shelf([]);
    for (let i = 0; i < MAX_RECENT + 3; i++) s = remember(s, `t${i}`);
    s = remember(s, "t5");
    expect(s.recent[0]).toBe("t5");
    expect(s.recent).toHaveLength(MAX_RECENT);
    expect(new Set(s.recent).size).toBe(MAX_RECENT);
  });

  it("does not show a pinned tool twice", () => {
    expect(shelfRecents(shelf(["a"], ["b", "a", "c"]))).toEqual(["b", "c"]);
  });
});

describe("arrow keys in the index", () => {
  // Two columns: 0-2 on the left, 3-4 on the right.
  const boxes = [{ left: 0, top: 0 }, { left: 0, top: 30 }, { left: 0, top: 60 }, { left: 300, top: 0 }, { left: 300, top: 30 }];

  it("follows the reading order up and down", () => {
    expect(nextIndex(boxes, 2, "ArrowDown")).toBe(3);
    expect(nextIndex(boxes, 4, "ArrowDown")).toBe(-1);
    expect(nextIndex(boxes, 0, "ArrowUp")).toBe(-1);
  });

  it("jumps to the closest row of the next column", () => {
    expect(nextIndex(boxes, 1, "ArrowRight")).toBe(4);
    expect(nextIndex(boxes, 2, "ArrowRight")).toBe(4);
    expect(nextIndex(boxes, 3, "ArrowLeft")).toBe(0);
    expect(nextIndex(boxes, 0, "ArrowLeft")).toBe(-1);
    expect(nextIndex(boxes, 3, "ArrowRight")).toBe(-1);
  });
});
