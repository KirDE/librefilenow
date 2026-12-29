import { describe, expect, it } from "vitest";
import en from "./en.json";
import es from "./es.json";

type Tree = { [key: string]: string | Tree };

function flat(tree: Tree, path = ""): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string" ? [[path + key, value] as [string, string]] : flat(value, `${path}${key}.`),
  );
}

const english = flat(en as Tree);
const spanish = new Map(flat(es as Tree));

// Names, formats and samples that read the same in both languages.
const SAME = new Set([
  "tools.catalog.yt-sponsorblock.name",
  "tools.catalog.doc-scribd.name",
  "tools.catalog.x-grok.name",
  "tools.catalog.ctf-xor.name",
  "settings.cookies.title",
  "settings.cookies.count_cookies",
  "settings.cookies.modal_total",
  "settings.cookies.paste_content_placeholder",
  "settings.cookies.paste_source_placeholder",
]);

describe("Spanish", () => {
  it("translates the tools, the cookies page and the advanced settings", () => {
    const left = english
      .filter(([key]) => /^(tools\.catalog|settings\.(cookies|advanced))\./.test(key))
      .filter(([key, text]) => spanish.get(key) === text && !SAME.has(key))
      .map(([key]) => key);
    expect(left).toEqual([]);
  });

  it("keeps every placeholder", () => {
    const marks = (text = "") => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
    const broken = english.filter(([key, text]) => marks(text).join() !== marks(spanish.get(key)).join()).map(([key]) => key);
    expect(broken).toEqual([]);
  });
});
