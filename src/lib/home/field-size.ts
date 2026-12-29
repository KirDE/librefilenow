/**
 * The largest font size, in pixels, at which `text` still fits in `width`.
 * Bricolage averages about half an em per character at the weight of the big fields.
 */
export function fittingSize(width: number, text: string): number {
  return width / Math.max(1, text.length) / 0.5;
}
