/**
 * Download presets on Home: a mode plus a quality, picked in one click. They
 * use the same values as the options panel, so nothing new reaches the backend.
 */
export type DownloadMode = "auto" | "audio" | "mute";
export type Choice = { mode: DownloadMode; quality: string };
export type Preset = Choice & { id: string; builtin: boolean };

export const BUILTIN_PRESETS: Preset[] = [
  { id: "best", mode: "auto", quality: "best", builtin: true },
  { id: "1080p", mode: "auto", quality: "1080p", builtin: true },
  { id: "audio", mode: "audio", quality: "best", builtin: true },
];

export const PRESETS_KEY = "libreget.home.presets";
export const MAX_SAVED_PRESETS = 6;
const QUALITIES = new Set(["best", "2160p", "1440p", "1080p", "720p", "480p", "360p"]);
const MODES = new Set(["auto", "audio", "mute"]);

export type PresetState = {
  saved: Choice[];
  /** The last choice picked or used, with the default quality in Settings at that moment. */
  picked: (Choice & { settingsQuality: string }) | null;
};

const EMPTY: PresetState = { saved: [], picked: null };

/** Quality is meaningless for audio, so every audio choice is the same one. */
export function normalizeChoice(choice: Choice): Choice {
  return choice.mode === "audio" ? { mode: "audio", quality: "best" } : { mode: choice.mode, quality: choice.quality };
}

export function sameChoice(a: Choice, b: Choice): boolean {
  const x = normalizeChoice(a);
  const y = normalizeChoice(b);
  return x.mode === y.mode && x.quality === y.quality;
}

const presetId = (c: Choice) => `${c.mode}-${c.quality}`;

function validChoice(value: unknown): Choice | null {
  const v = value as Partial<Choice> | null;
  if (!v || !MODES.has(v.mode as string) || !QUALITIES.has(v.quality as string)) return null;
  return normalizeChoice({ mode: v.mode as DownloadMode, quality: v.quality as string });
}

export function parsePresets(raw: string | null): PresetState {
  if (!raw) return EMPTY;
  try {
    const data = JSON.parse(raw);
    const saved = (Array.isArray(data?.saved) ? data.saved : [])
      .map(validChoice)
      .filter((c: Choice | null): c is Choice => c !== null)
      .slice(0, MAX_SAVED_PRESETS);
    const picked = validChoice(data?.picked);
    return {
      saved,
      picked: picked && typeof data.picked.settingsQuality === "string"
        ? { ...picked, settingsQuality: data.picked.settingsQuality }
        : null,
    };
  } catch {
    return EMPTY;
  }
}

export function allPresets(state: PresetState): Preset[] {
  return [...BUILTIN_PRESETS, ...state.saved.map((c) => ({ ...c, id: presetId(c), builtin: false }))];
}

export function findPreset(state: PresetState, choice: Choice): Preset | undefined {
  return allPresets(state).find((p) => sameChoice(p, choice));
}

export function savePreset(state: PresetState, choice: Choice): PresetState {
  if (findPreset(state, choice)) return state;
  return { ...state, saved: [...state.saved, normalizeChoice(choice)].slice(-MAX_SAVED_PRESETS) };
}

export function removePreset(state: PresetState, choice: Choice): PresetState {
  return { ...state, saved: state.saved.filter((c) => !sameChoice(c, choice)) };
}

export function pickPreset(state: PresetState, choice: Choice, settingsQuality: string): PresetState {
  return { ...state, picked: { ...normalizeChoice(choice), settingsQuality } };
}

/** Remembers what a download really used, wherever it was chosen: the latest decision wins. */
export function rememberUsed(state: PresetState, choice: Choice, settingsQuality: string): PresetState {
  const used = validChoice(choice.quality === "audio" ? { mode: "audio", quality: "best" } : choice);
  return used ? pickPreset(state, used, settingsQuality) : state;
}

/**
 * The choice a new link starts with. The last choice is remembered until the
 * default quality changes in Settings: the later decision wins.
 */
export function startingChoice(state: PresetState, settingsQuality: string, lastMode?: string | null): Choice {
  if (state.picked && state.picked.settingsQuality === settingsQuality) {
    return { mode: state.picked.mode, quality: state.picked.quality };
  }
  if (settingsQuality === "audio") return { mode: "audio", quality: "best" };
  return { mode: lastMode === "audio" || lastMode === "mute" ? lastMode : "auto", quality: settingsQuality || "best" };
}
