export type TypographySettings = {
  font_display: string;
  font_body: string;
  font_mono: string;
  line_height_base: number;
  spacing_scale: number;
  preset_name: string | null;
};

/** Name the backend stores for people who never opened Settings > Typography. */
export const DEFAULT_PRESET = "libreget-default";

export const TYPOGRAPHY_DEFAULTS: TypographySettings = {
  font_display: "Bricolage Grotesque Variable",
  font_body: "DM Sans",
  font_mono: "IBM Plex Mono",
  line_height_base: 1.5,
  spacing_scale: 1.0,
  preset_name: DEFAULT_PRESET,
};

/**
 * The default preset is defined here, not by the fonts saved next to its name:
 * older settings files carry "libreget-default" with the previous body font.
 * Any other preset, or a custom mix (preset_name null), is used as saved.
 */
export function resolveTypography(typo: TypographySettings | null | undefined): TypographySettings {
  if (!typo || typo.preset_name === DEFAULT_PRESET) return TYPOGRAPHY_DEFAULTS;
  return typo;
}

const SYSTEM_STACK = "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
const SANS_FALLBACK = "ui-sans-serif, system-ui, sans-serif";

function stack(font: string): string {
  const name = font.trim();
  switch (name) {
    case "System":
    case "system-ui":
      return SYSTEM_STACK;
    // Bricolage Grotesque has no Greek or Cyrillic, so Inter covers those.
    case "Bricolage Grotesque Variable":
      return `'Bricolage Grotesque Variable', 'Bricolage Grotesque', 'Inter', ${SANS_FALLBACK}`;
    case "DM Sans":
      return `'DM Sans', 'Inter', ${SANS_FALLBACK}`;
    case "Inter":
      return `'Inter', 'DM Sans', ${SANS_FALLBACK}`;
    case "IBM Plex Mono":
      return "'IBM Plex Mono', ui-monospace, monospace";
    default:
      return `'${name}', ${SANS_FALLBACK}`;
  }
}

export const displayFontStack = stack;
export const bodyFontStack = stack;

export function monoFontStack(font: string): string {
  return `'${font.trim()}', ui-monospace, 'Cascadia Mono', Consolas, monospace`;
}
