import { nextIndex, type Arrow } from "$lib/tools/shelf";

const LINKS = "a[data-tool-link]";
const SEARCH = "[data-tools-search]";

/**
 * Keyboard for the tools index: arrows move between tools, "/" goes back to
 * the search field and Up on the first tool does too.
 */
export function indexKeys(node: HTMLElement) {
  function onKey(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const search = node.querySelector<HTMLInputElement>(SEARCH);
    const active = document.activeElement as HTMLElement | null;
    if (e.key === "/" && active !== search && !active?.closest("input, textarea, select")) {
      e.preventDefault();
      search?.focus();
      return;
    }
    if (!e.key.startsWith("Arrow")) return;
    const links = [...node.querySelectorAll<HTMLElement>(LINKS)];
    if (active === search) {
      if (e.key !== "ArrowDown") return;
      e.preventDefault();
      links[0]?.focus();
      return;
    }
    const from = links.indexOf(active as HTMLElement);
    if (from < 0) return;
    e.preventDefault();
    const boxes = links.map((link) => link.getBoundingClientRect());
    const to = nextIndex(boxes, from, e.key as Arrow);
    if (to >= 0) links[to].focus();
    else if (e.key === "ArrowUp") search?.focus();
  }
  window.addEventListener("keydown", onKey);
  return { destroy: () => window.removeEventListener("keydown", onKey) };
}
