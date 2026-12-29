import { PLATFORM_GLYPHS, type GlyphShape } from "$lib/icons/platform-glyphs";
import type { GlyphMask } from "./halftone";

/** Platforms with an official solid mark in static/brands. */
const BRAND_FILES: Record<string, string> = {
  instagram: "instagram",
  reddit: "reddit",
  spotify: "spotify",
  telegram: "telegram",
  tiktok: "tiktok",
  twitch: "twitch",
  twitter: "x",
  youtube: "youtube",
};

/** The app's own marks: solid shapes on the same 24×24 grid. */
const OWN_MARKS: Record<string, GlyphShape[]> = {
  arrow: [{ d: "M8.4 0.5h7.2v12.5h6.9L12 23.5 1.5 13h6.9z", fill: true }],
  batch: [{ d: "M4 3.5l8 5.5 8-5.5M4 10l8 5.5 8-5.5M4 16.5l8 5.5 8-5.5" }],
  search: [{ d: "M10 3.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15 15l6 6" }],
  file: [{ d: "M5 1.5h9l5.5 5.5v15.5H5z", fill: true }],
};

const ALIASES: Record<string, string> = { magnet: "file", p2p: "file", direct_file: "file", x: "twitter" };

const SIZE = 96;
const cache = new Map<string, Promise<GlyphMask>>();

export function glyphForPlatform(platform: string): string {
  const id = ALIASES[platform] ?? platform;
  return id in OWN_MARKS || id in BRAND_FILES || id in PLATFORM_GLYPHS ? id : "generic";
}

async function draw(id: string): Promise<GlyphMask> {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { size: 1, data: new Uint8Array(1) };

  const brand = BRAND_FILES[id];
  let drawn = false;
  if (brand) {
    const image = new Image();
    image.src = `/brands/${brand}.svg`;
    try {
      await image.decode();
      ctx.drawImage(image, 0, 0, SIZE, SIZE);
      drawn = true;
    } catch {
      // Fall through to the line drawing.
    }
  }
  if (!drawn) {
    ctx.scale(SIZE / 24, SIZE / 24);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.4;
    for (const shape of OWN_MARKS[id] ?? PLATFORM_GLYPHS[id] ?? PLATFORM_GLYPHS.generic) {
      const path = new Path2D(shape.d);
      if (shape.fill) ctx.fill(path);
      else ctx.stroke(path);
    }
  }
  const pixels = ctx.getImageData(0, 0, SIZE, SIZE).data;
  const data = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < data.length; i++) data[i] = pixels[i * 4 + 3];
  return { size: SIZE, data };
}

export function glyphMask(id: string): Promise<GlyphMask> {
  let mask = cache.get(id);
  if (!mask) cache.set(id, (mask = draw(id)));
  return mask;
}
