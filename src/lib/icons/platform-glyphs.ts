/**
 * Line drawings of each platform on a 24×24 grid. PlatformIcon renders them as
 * small icons; the Home halftone rasterises the same data as its print screen.
 */
export type GlyphShape = { d: string; fill?: boolean };

const dot = (cx: number, cy: number, r: number): GlyphShape => ({
  d: `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`,
  fill: true,
});
const ring = (cx: number, cy: number, r: number): GlyphShape => ({ d: dot(cx, cy, r).d });
const line = (...ds: string[]): GlyphShape[] => ds.map((d) => ({ d }));
const box = (x: number, y: number, w: number, h: number, r: number): GlyphShape => ({
  d: `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`,
});

export const PLATFORM_GLYPHS: Record<string, GlyphShape[]> = {
  instagram: [box(2, 2, 20, 20, 5), ring(12, 12, 5), dot(17.5, 6.5, 1.5)],
  tiktok: line("M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"),
  twitter: line("M4 4l16 16M20 4L4 20"),
  reddit: [ring(12, 14, 8), ...line("M12 6V2", "M12 6l4-2"), dot(9, 13, 1), dot(15, 13, 1), ...line("M9 17c1.5 1 4.5 1 6 0")],
  twitch: line("M21 2H3v16h5v4l4-4h5l4-4V2z", "M11 11V7M15 11V7"),
  pinterest: [ring(12, 10, 8), ...line("M10 14l-2 8", "M10 14c1 2 4 2 5 0")],
  bluesky: line("M12 4C9 7 5 10 5 13a4 4 0 0 0 7 2.5", "M12 4c3 3 7 6 7 9a4 4 0 0 1-7 2.5", "M12 15.5V20"),
  hotmart: line("M7 4v16M17 4v16M7 12h10"),
  vimeo: line("M3 8.5C3 8.5 5 7 7 7c3 0 3.5 3 3 6s-3 7-5 7c-1.5 0-2.5-1-2.5-1", "M21 4c0 2.5-3 10.5-5.5 10.5S13 11 13 11"),
  telegram: line("M15 10l-4 4l6 6l4 -16l-18 7l4 2l2 6l3 -4"),
  youtube: [box(2, 4, 20, 16, 4), ...line("M10 9l5 3l-5 3z")],
  soundcloud: line("M2 17l.5-5 .5 5M5 17l.5-8 .5 8M8 17l.5-10 .5 10M11 17l.5-7 .5 7", "M14 17V7a3 3 0 0 1 3-3c2 0 4 1 5 3v10H14z"),
  facebook: line("M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"),
  dailymotion: [...line("M12 4v7"), ring(14, 14, 5), ...line("M4 4v2")],
  bilibili: [box(3, 6, 18, 14, 3), ...line("M8 6l-2-3M16 6l2-3"), dot(9, 13, 1), dot(15, 13, 1)],
  snapchat: line("M12 3c-3 0-5 2.5-5 6v1c-1 0-2 .5-2 1s1 1 2 1c-1 2-3 3-3 3h16s-2-1-3-3c1 0 2-.5 2-1s-1-1-2-1v-1c0-3.5-2-6-5-6z"),
  tumblr: line("M14 21h-4a3 3 0 0 1-3-3v-5H5V9a4 4 0 0 0 4-4V3h4v5h3v5h-3v4a1 1 0 0 0 1 1h3v3z"),
  vk: line("M2 8h3l3 8 3-8h3", "M18 8v4c0 3-1 4-2 5l3 3"),
  gdocs: [...line("M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z", "M14 2v6h6"), box(8, 12, 8, 6, 1)],
  generic: line("M9 15l6 -6", "M11 6l.463 -.536a5 5 0 0 1 7.071 7.072L18 13", "M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071L6 11"),
};

export const UNKNOWN_GLYPH: GlyphShape[] = [ring(12, 12, 10), ...line("M12 16v.01M12 8v4")];
