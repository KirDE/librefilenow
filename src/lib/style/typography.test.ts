import { describe, expect, it } from "vitest";
import { TYPOGRAPHY_DEFAULTS, bodyFontStack, resolveTypography } from "./typography";

const saved = {
  font_display: "Inter",
  font_body: "Inter",
  font_mono: "IBM Plex Mono",
  line_height_base: 1.45,
  spacing_scale: 0.9,
  preset_name: null,
};

describe("resolveTypography", () => {
  it("uses the default when nothing is saved", () => {
    expect(resolveTypography(undefined)).toBe(TYPOGRAPHY_DEFAULTS);
  });

  it("follows the current definition of the default preset, not the fonts saved with it", () => {
    expect(resolveTypography({ ...saved, preset_name: "libreget-default" })).toBe(TYPOGRAPHY_DEFAULTS);
  });

  it("keeps any other choice exactly as saved", () => {
    expect(resolveTypography(saved)).toBe(saved);
    const compact = { ...saved, preset_name: "compact" };
    expect(resolveTypography(compact)).toBe(compact);
  });
});

describe("font stacks", () => {
  it("falls back to Inter where the chosen font lacks Greek or Cyrillic", () => {
    expect(bodyFontStack("DM Sans")).toContain("'Inter'");
    expect(bodyFontStack("Bricolage Grotesque Variable")).toContain("'Inter'");
  });

  it("does not quote the system keyword as a font name", () => {
    expect(bodyFontStack("System")).not.toContain("'System'");
    expect(bodyFontStack("system-ui")).not.toContain("'system-ui'");
  });
});
