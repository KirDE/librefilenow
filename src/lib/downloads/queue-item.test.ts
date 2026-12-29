import { describe, expect, it } from "vitest";
import type { StreamInfo } from "$lib/stores/download-store.svelte";
import { elapsed, isTransferPhase, isVideoFile, phaseKey, plannedSize, rowStatusKey, streamSummary } from "./queue-item";

const video = { format_id: "137", ext: "mp4", vcodec: "avc1.640028", acodec: "none", height: 1080, fps: 60, filesize: 900 } as StreamInfo;
const audio = { format_id: "140", ext: "m4a", vcodec: "none", acodec: "mp4a.40.2", filesize: 100 } as StreamInfo;

describe("queue item facts", () => {
  it("describes the streams that are really downloading", () => {
    expect(streamSummary({ stream: video }, "Audio")).toBe("1080p60 mp4, avc1");
    expect(streamSummary({ stream: audio, streamsDone: [video] }, "Audio")).toBe("1080p60 mp4, avc1 + mp4a");
    expect(streamSummary({ stream: audio }, "Audio")).toBe("Audio m4a, mp4a");
    expect(streamSummary({}, "Audio")).toBeNull();
  });

  it("names a status only when the bar does not already say it", () => {
    expect(rowStatusKey({ status: "downloading", phase: "downloading" })).toBeNull();
    expect(rowStatusKey({ status: "downloading", phase: "downloading_video" })).toBeNull();
    expect(rowStatusKey({ status: "downloading", phase: "something_new" })).toBeNull();
    expect(rowStatusKey({ status: "downloading", phase: "merging" })).toBe("downloads.phase_merging");
    expect(rowStatusKey({ status: "downloading", phase: "stalled" })).toBe("downloads.phase_stalled");
    expect(rowStatusKey({ status: "paused", phase: "merging" })).toBe("downloads.status.paused");
    expect(rowStatusKey({ status: "complete", phase: "merging" })).toBeNull();
    expect(phaseKey(undefined)).toBe("downloads.phase_downloading");
  });

  it("adds up the announced sizes", () => {
    expect(plannedSize({ stream: audio, streamsDone: [video] })).toBe(1000);
    expect(plannedSize({})).toBeNull();
  });

  it("trusts the file extension over the declared kind", () => {
    expect(isVideoFile({ filePath: "C:\\files\\song.mp3", queueKind: "video" })).toBe(false);
    expect(isVideoFile({ filePath: "/files/clip.MKV", queueKind: "generic" })).toBe(true);
    expect(isVideoFile({ filePath: null, downloadMode: "video" })).toBe(true);
  });

  it("knows which phases move bytes", () => {
    expect(isTransferPhase("downloading_audio")).toBe(true);
    expect(isTransferPhase(undefined)).toBe(true);
    expect(isTransferPhase("merging")).toBe(false);
  });

  it("formats elapsed time", () => {
    expect(elapsed(1_000, 1_500)).toBeNull();
    expect(elapsed(1_000, 66_000)).toBe("1:05");
    expect(elapsed(1_000, 3_726_000)).toBe("1:02:05");
    expect(elapsed(null, 5)).toBeNull();
  });
});
