import type { LibreState } from "./librebox-controller";
import type { HalftoneScene } from "./halftone";

/** The part of a queue item the progress maths needs. */
export type ProgressItem = {
  status: string;
  percent: number;
  platform?: string;
  downloadedBytes?: number;
  totalBytes?: number | null;
};

export function isRunning(item: ProgressItem): boolean {
  return item.status === "downloading";
}

/**
 * Progress (0..1) of everything downloading. Weighted by size when every size
 * is known, so one small file cannot make a large queue look nearly finished.
 */
export function aggregateProgress(items: Iterable<ProgressItem>): number {
  const running = [...items].filter(isRunning);
  if (running.length === 0) return 0;
  const sized = running.every((i) => (i.totalBytes ?? 0) > 0 && i.downloadedBytes !== undefined);
  if (sized) {
    const total = running.reduce((n, i) => n + (i.totalBytes ?? 0), 0);
    const got = running.reduce((n, i) => n + Math.min(i.downloadedBytes ?? 0, i.totalBytes ?? 0), 0);
    return got / total;
  }
  return running.reduce((n, i) => n + Math.max(0, Math.min(100, i.percent || 0)), 0) / running.length / 100;
}

/** What Home prints right now. The link in hand comes first, then the queue. */
export function homeScene(input: {
  state: LibreState;
  items: ProgressItem[];
  justFinished: string | null;
  glyphFor: (platform: string) => string;
}): HalftoneScene {
  const { state, items, justFinished, glyphFor } = input;
  const shape = (glyph: string): HalftoneScene => ({ kind: "shape", glyph, progress: 0 });

  if (state.kind === "detected") return shape(glyphFor(state.info.platform));
  if (state.kind === "preparing" || state.kind === "error") return shape(glyphFor(state.platform));
  if (state.kind === "batch") return shape("batch");
  if (state.kind === "searching" || state.kind === "search-results") return shape("search");

  if (justFinished !== null) return { kind: "done", glyph: glyphFor(justFinished), progress: 1 };

  const running = items.filter(isRunning);
  if (running.length > 0) {
    return {
      kind: "fill",
      glyph: glyphFor(running[0].platform ?? "generic"),
      progress: Math.round(aggregateProgress(running) * 200) / 200,
    };
  }
  return { kind: "idle", glyph: "arrow", progress: 0 };
}
