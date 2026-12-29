/** Moves an overlay to the end of the body, so no scrolling or container-sized parent can clip it. */
export function toBody(node: HTMLElement) {
  document.body.appendChild(node);
  return { destroy: () => node.remove() };
}
