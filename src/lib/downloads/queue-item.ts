import type { StreamInfo } from "$lib/stores/download-store.svelte";

const VIDEO_EXTENSIONS = new Set([
  "mp4", "mkv", "webm", "mov", "avi", "ts", "m4v", "flv", "wmv", "mpg", "mpeg", "3gp", "ogv", "m2ts", "mts",
]);

/** Steps that move no bytes, so speed and time left mean nothing. */
const NON_TRANSFER_PHASES = new Set([
  "preparing", "fetching_info", "starting", "connecting", "queued_starting",
  "waiting_rate_limit", "merging", "extracting_audio", "embedding_subtitles", "postprocessing",
]);

type Streams = { stream?: StreamInfo | null; streamsDone?: StreamInfo[] | null };
type FileFacts = { filePath?: string | null; fileCount?: number | null; downloadMode?: string | null; queueKind?: string | null };

const allStreams = (item: Streams): StreamInfo[] => [...(item.streamsDone ?? []), ...(item.stream ? [item.stream] : [])];
const codec = (name: string | null | undefined): string | null => (name && name !== "none" ? name.split(".")[0] : null);

const PLAIN_PHASES = new Set(["downloading", "downloading_video", "downloading_audio", "archiving", "queued"]);
const NAMED_PHASES = new Set([...NON_TRANSFER_PHASES, "finalizing", "stalled", "downloading_video", "downloading_audio"]);

/** Translation key of what the backend is doing right now. */
export function phaseKey(phase: string | undefined): string {
  return `downloads.phase_${phase && NAMED_PHASES.has(phase) ? phase : "downloading"}`;
}

/**
 * The one word of status a row needs. A plain download needs none: the
 * percentage and the bar already say it.
 */
export function rowStatusKey(item: { status: string; phase?: string }): string | null {
  if (item.status === "paused" || item.status === "seeding") return `downloads.status.${item.status}`;
  if (item.status !== "downloading" || !item.phase || PLAIN_PHASES.has(item.phase)) return null;
  const key = phaseKey(item.phase);
  return key === "downloads.phase_downloading" ? null : key;
}

export function isTransferPhase(phase: string | undefined): boolean {
  return !phase || !NON_TRANSFER_PHASES.has(phase);
}

export function isVideoFile(item: FileFacts): boolean {
  if (item.filePath && (item.fileCount ?? 1) <= 1) {
    const name = item.filePath.replace(/\\/g, "/").split("/").pop() ?? "";
    const dot = name.lastIndexOf(".");
    if (dot > 0 && dot < name.length - 1) return VIDEO_EXTENSIONS.has(name.slice(dot + 1).toLowerCase());
  }
  return item.downloadMode === "video" || item.queueKind === "video";
}

/** What is really coming down, as yt-dlp reports it: "1080p60 mp4, avc1 and mp4a". */
export function streamSummary(item: Streams, audioLabel: string): string | null {
  const all = allStreams(item);
  if (all.length === 0) return null;
  const video = all.find((s) => codec(s.vcodec));
  const audio = all.find((s) => codec(s.acodec));
  const main = video ?? audio ?? all[all.length - 1];
  const v = codec(main.vcodec);
  const a = codec(main.acodec);
  let what: string | null = null;
  if (v) what = main.height ? `${main.height}p${main.fps && main.fps >= 48 ? Math.round(main.fps) : ""}` : (main.format_note ?? main.format_id);
  else if (a) what = audioLabel;
  const codecs = [v ?? a, video && audio && audio !== video ? codec(audio.acodec) : null].filter(Boolean).join(" + ");
  return [[what, main.ext].filter(Boolean).join(" "), codecs].filter(Boolean).join(", ") || null;
}

/** Size announced by the streams, for when the real total is not known yet. */
export function plannedSize(item: Streams): number | null {
  const sum = allStreams(item).reduce((total, s) => total + (s.filesize ?? 0), 0);
  return sum > 0 ? sum : null;
}

export function elapsed(startedAtMs: number | null | undefined, now: number): string | null {
  if (!startedAtMs) return null;
  const s = Math.max(0, Math.floor((now - startedAtMs) / 1000));
  if (s < 1) return null;
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const two = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${two(m % 60)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
