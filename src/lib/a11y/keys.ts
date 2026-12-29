/** Arrow-key behaviour of menus and radio groups, shared by every component that uses those roles. */

/** Where a key moves inside a list of `count` items, or null when it does not move. */
export function moveIndex(key: string, index: number, count: number, kind: "menu" | "radio", rtl = false): number | null {
  if (count === 0) return null;
  const [back, forward] = rtl ? ["ArrowRight", "ArrowLeft"] : ["ArrowLeft", "ArrowRight"];
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (key === "ArrowDown" || (kind === "radio" && key === forward)) return (index + 1) % count;
  if (key === "ArrowUp" || (kind === "radio" && key === back)) return index <= 0 ? count - 1 : index - 1;
  return null;
}

export const menuItems = (menu: HTMLElement | null): HTMLElement[] =>
  menu ? [...menu.querySelectorAll<HTMLElement>("[role=menuitem]")] : [];

/** Keyboard of an open menu. `hide` receives whether focus goes back to the button that opened it. */
export function onMenuKey(e: KeyboardEvent, menu: HTMLElement | null, hide: (returnFocus: boolean) => void) {
  if (e.key === "Escape") {
    e.preventDefault();
    hide(true);
    return;
  }
  if (e.key === "Tab") {
    hide(false);
    return;
  }
  const items = menuItems(menu);
  const to = moveIndex(e.key, items.indexOf(document.activeElement as HTMLElement), items.length, "menu");
  if (to === null) return;
  e.preventDefault();
  items[to].focus();
}

/** Arrow keys for a radio group made of buttons: they move the focus and choose at once. */
export function radioKeys(node: HTMLElement) {
  function onKey(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const radios = [...node.querySelectorAll<HTMLElement>("[role=radio]")];
    const from = radios.indexOf(document.activeElement as HTMLElement);
    if (from < 0) return;
    const to = moveIndex(e.key, from, radios.length, "radio", getComputedStyle(node).direction === "rtl");
    if (to === null) return;
    e.preventDefault();
    radios[to].focus();
    radios[to].click();
  }
  node.addEventListener("keydown", onKey);
  return { destroy: () => node.removeEventListener("keydown", onKey) };
}
