import { PALETTE_RECENT_KEY, parseRecent, rememberChoice } from "$lib/shell/palette";
import type { LineIconName } from "$lib/icons/line-icons";

export type CommandPaletteItem = {
  id: string;
  label: string;
  /** Muted text after the name, when the name alone is not enough. */
  detail?: string;
  group: string;
  keywords?: string;
  icon?: LineIconName;
  action: () => void;
};

let open = $state(false);
let query = $state("");
let selectedIndex = $state(0);
let items = $state<CommandPaletteItem[]>([]);
let recent = $state<string[]>(typeof localStorage === "undefined" ? [] : parseRecent(localStorage.getItem(PALETTE_RECENT_KEY)));

export function openCommandPalette() {
  open = true;
  query = "";
  selectedIndex = 0;
}

export function closeCommandPalette() {
  open = false;
  query = "";
  selectedIndex = 0;
}

export function isCommandPaletteOpen(): boolean {
  return open;
}

export function getCommandPaletteQuery(): string {
  return query;
}

export function setCommandPaletteQuery(value: string) {
  query = value;
  selectedIndex = 0;
}

export function getCommandPaletteRecent(): string[] {
  return recent;
}

export function getCommandPaletteItems(): CommandPaletteItem[] {
  return items;
}

export function setCommandPaletteItems(next: CommandPaletteItem[]) {
  items = next;
}

export function getCommandPaletteSelectedIndex(): number {
  return selectedIndex;
}

export function setCommandPaletteSelectedIndex(index: number) {
  selectedIndex = index;
}

export function moveCommandPaletteSelection(delta: number, filteredCount: number) {
  if (filteredCount <= 0) return;
  selectedIndex = (selectedIndex + delta + filteredCount) % filteredCount;
}

export function runCommandPaletteSelected(filtered: CommandPaletteItem[]) {
  const item = filtered[selectedIndex];
  if (!item) return;
  closeCommandPalette();
  if (items.some((known) => known.id === item.id)) {
    recent = rememberChoice(recent, item.id);
    try {
      localStorage.setItem(PALETTE_RECENT_KEY, JSON.stringify(recent));
    } catch {}
  }
  item.action();
}
