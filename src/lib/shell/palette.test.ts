import { describe, expect, it } from "vitest";
import { arrangePalette, linkInQuery, MAX_RECENT, parseRecent, rememberChoice, shortLink } from "./palette";

const items = [
  { id: "nav-home", label: "Home", group: "Go to" },
  { id: "tool-gif", label: "Video to GIF", group: "Tools", keywords: "convert animated" },
  { id: "nav-about", label: "About", group: "Go to" },
  { id: "tool-pdf", label: "Merge", group: "Tools", keywords: "pdf join convert" },
];
const ids = (list: { id: string }[]) => list.map((item) => item.id);

describe("command palette", () => {
  it("keeps each group together so the arrow keys follow the screen", () => {
    expect(ids(arrangePalette(items, "", [], "Recent"))).toEqual(["nav-home", "nav-about", "tool-gif", "tool-pdf"]);
  });

  it("puts recent choices first, once, under their own heading", () => {
    const list = arrangePalette(items, "", ["tool-pdf", "gone"], "Recent");
    expect(ids(list)).toEqual(["tool-pdf", "nav-home", "nav-about", "tool-gif"]);
    expect(list[0].group).toBe("Recent");
  });

  it("ranks matches by recent use, then by name, then by keyword", () => {
    expect(ids(arrangePalette(items, "convert", ["tool-pdf"], "Recent"))).toEqual(["tool-pdf", "tool-gif"]);
    expect(ids(arrangePalette(items, "m", [], "Recent"))).toEqual(["tool-pdf", "nav-home", "tool-gif"]);
    expect(arrangePalette(items, "zzz", ["nav-home"], "Recent")).toEqual([]);
  });

  it("remembers the last choices without repeats", () => {
    expect(rememberChoice(["a", "b"], "b")).toEqual(["b", "a"]);
    expect(rememberChoice(["1", "2", "3", "4", "5"], "6")).toHaveLength(MAX_RECENT);
    expect(parseRecent("{broken")).toEqual([]);
    expect(parseRecent('["a", 3, "b"]')).toEqual(["a", "b"]);
  });

  it("recognises a query that is a link", () => {
    expect(linkInQuery(" https://example.com/v ")).toBe("https://example.com/v");
    expect(linkInQuery("see https://example.com/v")).toBeNull();
    expect(linkInQuery("home")).toBeNull();
  });

  it("shortens a link for one row", () => {
    expect(shortLink("https://www.example.com/")).toBe("example.com");
    expect(shortLink("https://example.com/abcdefghij", 14)).toBe("example.com/a…");
  });
});
