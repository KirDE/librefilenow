import { describe, expect, it } from "vitest";
import { collectDrop, linksFromText, mergeLinks } from "./collect";

const noLists = async () => [];

describe("dropped content", () => {
  it("reads one link per line, skips comments and removes repeats", () => {
    const text = "# saved links\nhttps://example.com/a\r\nhttps://example.com/b\nhttps://example.com/a\n";
    expect(linksFromText(text)).toEqual(["https://example.com/a", "https://example.com/b"]);
  });

  it("finds links inside prose", () => {
    expect(linksFromText("Watch https://example.com/a, then https://example.com/b.")).toEqual([
      "https://example.com/a",
      "https://example.com/b",
    ]);
  });

  it("treats two spellings of one address as the same link", () => {
    expect(mergeLinks(["https://Example.com"], ["https://example.com/", " https://example.com/x "])).toEqual([
      "https://Example.com",
      "https://example.com/x",
    ]);
  });

  it("keeps a torrent path with spaces whole", async () => {
    expect(await collectDrop({ paths: ["D:\\My files\\open book.torrent"] }, noLists)).toEqual(["D:\\My files\\open book.torrent"]);
  });

  it("joins lists, torrents and text, and ignores other files", async () => {
    const lists: Record<string, string[]> = { "/a.txt": ["https://example.com/1", "https://example.com/2"] };
    const links = await collectDrop(
      { paths: ["/a.txt", "/photo.jpg", "/b.TORRENT"], texts: ["https://example.com/2 https://example.com/3"] },
      async (path) => lists[path],
    );
    expect(links).toEqual(["https://example.com/1", "https://example.com/2", "/b.TORRENT", "https://example.com/3"]);
  });

  it("still uses the rest when a list cannot be read", async () => {
    const links = await collectDrop({ paths: ["/gone.txt", "/b.torrent"] }, async () => {
      throw new Error("Read error");
    });
    expect(links).toEqual(["/b.torrent"]);
  });

  it("returns nothing for text without links", async () => {
    expect(await collectDrop({ texts: ["12"] }, noLists)).toEqual([]);
  });
});
