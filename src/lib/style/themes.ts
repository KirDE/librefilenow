export type ThemeOption = { id: string; label: string; labelKey?: string };

/** Every selectable theme. Colours live in app.css only; previews read them from there. */
export const THEMES: ThemeOption[] = [
  { id: "system", label: "System", labelKey: "settings.appearance.theme_system" },
  { id: "light", label: "Light", labelKey: "settings.appearance.theme_light" },
  { id: "dark", label: "Dark", labelKey: "settings.appearance.theme_dark" },
  { id: "catppuccin-latte", label: "Catppuccin Latte" },
  { id: "catppuccin-frappe", label: "Catppuccin Frappé" },
  { id: "catppuccin-macchiato", label: "Catppuccin Macchiato" },
  { id: "catppuccin-mocha", label: "Catppuccin Mocha" },
  { id: "one-dark-pro", label: "One Dark Pro" },
  { id: "dracula", label: "Dracula" },
  { id: "nyxvamp-veil", label: "NyxVamp Veil" },
  { id: "nyxvamp-obsidian", label: "NyxVamp Obsidian" },
  { id: "nyxvamp-radiance", label: "NyxVamp Radiance" },
  { id: "eink-day", label: "E-ink Day" },
  { id: "eink-sepia", label: "E-ink Sepia" },
  { id: "eink-night", label: "E-ink Night" },
];
