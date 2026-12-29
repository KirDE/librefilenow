import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEMES } from "./themes";

describe("theme list", () => {
  it("offers exactly the themes app.css defines, plus system", () => {
    const css = readFileSync("src/app.css", "utf8");
    const defined = new Set([...css.matchAll(/\[data-theme="([^"]+)"\]/g)].map((m) => m[1]));
    const offered = THEMES.map((t) => t.id).filter((id) => id !== "system");
    expect([...offered].sort()).toEqual([...defined].sort());
    expect(new Set(offered).size).toBe(offered.length);
  });
});

describe("text contrast", () => {
  type Rgb = [number, number, number];
  const css = readFileSync("src/app.css", "utf8");
  const parse = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
  const over = (top: Rgb, share: number, under: Rgb): Rgb => top.map((c, i) => Math.round(c * share + under[i] * (1 - share))) as Rgb;
  const light = (color: Rgb) => {
    const [r, g, b] = color.map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: Rgb, b: Rgb) => {
    const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  /** Colours of a theme; the first block of app.css is the fallback for all of them. */
  function tokens(id: string) {
    const blocks = [...css.matchAll(/^(:root, )?\[data-theme="([^"]+)"\] \{([^}]*)\}/gm)];
    const own = blocks.filter((b) => b[1] || b[2] === id).map((b) => b[3]).join("\n");
    return (name: string): Rgb => {
      const all = [...own.matchAll(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})\\b`, "g"))];
      expect(all.length, `${id} ${name}`).toBeGreaterThan(0);
      return parse(all[all.length - 1][1]);
    };
  }

  it.each(THEMES.map((t) => t.id).filter((id) => id !== "system"))("%s keeps small text readable", (id) => {
    const token = tokens(id);
    const [pane, primary, sidebar] = [token("--pane"), token("--primary"), token("--sidebar-bg")];
    const [dim, accentText] = [token("--tertiary"), token("--accent-text")];
    // `--accent-soft`, behind the selected segment, is 14% of the accent.
    const selected = over(token("--accent"), 0.14, pane);
    const pairs: [string, Rgb, Rgb][] = [
      ["muted text on the sidebar", dim, sidebar],
      ["muted text on the page", dim, pane],
      ["muted text on Home", dim, primary],
      ["accent text on the page", accentText, pane],
      ["accent text on Home", accentText, primary],
      ["accent text in the selected segment", accentText, selected],
      ["text on the main button", token("--on-cta"), token("--cta")],
      ["text on the accent", token("--on-accent"), token("--accent")],
    ];
    const poor = pairs.filter(([, a, b]) => contrast(a, b) < 4.5).map(([name, a, b]) => `${name}: ${contrast(a, b).toFixed(2)}`);
    expect(poor).toEqual([]);
  });
});
