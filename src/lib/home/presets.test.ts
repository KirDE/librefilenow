import { describe, expect, it } from "vitest";
import {
  allPresets,
  findPreset,
  MAX_SAVED_PRESETS,
  parsePresets,
  pickPreset,
  rememberUsed,
  removePreset,
  savePreset,
  startingChoice,
} from "./presets";

const empty = parsePresets(null);

describe("home presets", () => {
  it("offers best, 1080p and audio from the start", () => {
    expect(allPresets(empty).map((p) => p.id)).toEqual(["best", "1080p", "audio"]);
  });

  it("treats every audio choice as the audio preset", () => {
    expect(findPreset(empty, { mode: "audio", quality: "720p" })?.id).toBe("audio");
  });

  it("saves a new combination once and removes it again", () => {
    const choice = { mode: "mute", quality: "720p" } as const;
    const once = savePreset(savePreset(empty, choice), choice);
    expect(once.saved).toEqual([choice]);
    expect(savePreset(empty, { mode: "auto", quality: "1080p" })).toBe(empty);
    expect(removePreset(once, choice).saved).toEqual([]);
  });

  it("keeps the newest presets when the list is full", () => {
    let state = empty;
    for (const mode of ["auto", "mute"] as const) {
      for (const quality of ["2160p", "1440p", "720p", "480p"]) state = savePreset(state, { mode, quality });
    }
    expect(state.saved).toHaveLength(MAX_SAVED_PRESETS);
    expect(state.saved.at(-1)).toEqual({ mode: "mute", quality: "480p" });
  });

  it("survives a round trip and ignores damaged data", () => {
    const state = pickPreset(savePreset(empty, { mode: "auto", quality: "720p" }), { mode: "audio", quality: "best" }, "best");
    expect(parsePresets(JSON.stringify(state))).toEqual(state);
    expect(parsePresets("{broken")).toEqual(empty);
    expect(parsePresets(JSON.stringify({ saved: [{ mode: "x", quality: "best" }, null], picked: 3 }))).toEqual(empty);
  });
});

describe("startingChoice", () => {
  it("uses the picked preset until Settings changes", () => {
    const state = pickPreset(empty, { mode: "auto", quality: "1080p" }, "best");
    expect(startingChoice(state, "best", "auto")).toEqual({ mode: "auto", quality: "1080p" });
    expect(startingChoice(state, "720p", "auto")).toEqual({ mode: "auto", quality: "720p" });
  });

  it("starts with the choice a download really used, even after a preset", () => {
    const picked = pickPreset(empty, { mode: "auto", quality: "best" }, "1080p");
    const used = rememberUsed(picked, { mode: "audio", quality: "best" }, "1080p");
    expect(startingChoice(used, "1080p", "auto")).toEqual({ mode: "audio", quality: "best" });
    // The quality list can also offer "audio" when a site has separate sound.
    expect(startingChoice(rememberUsed(picked, { mode: "auto", quality: "audio" }, "1080p"), "1080p")).toEqual({ mode: "audio", quality: "best" });
  });

  it("keeps the previous behaviour when nothing was picked", () => {
    expect(startingChoice(empty, "audio", "auto")).toEqual({ mode: "audio", quality: "best" });
    expect(startingChoice(empty, "720p", "mute")).toEqual({ mode: "mute", quality: "720p" });
    expect(startingChoice(empty, "720p", null)).toEqual({ mode: "auto", quality: "720p" });
  });
});
