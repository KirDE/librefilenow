import { invoke } from "@tauri-apps/api/core";
import { applyRule, savedAccounts } from "./download-defaults";
import { parsePresets, PRESETS_KEY, startingChoice } from "./presets";
import type { PlatformInfo } from "./librebox-controller";
import type { AppSettings } from "$lib/stores/settings-store.svelte";

/** These need a login, a file selection or a confirmation, so Home has to ask first. */
const NEEDS_HOME = new Set(["hotmart", "udemy", "p2p", "magnet", "torrent"]);

/**
 * Starts a download with the choices Home would start with, rules and saved account included.
 * `started` is false when there is something to decide first and Home should open instead.
 */
export async function downloadNow(link: string, settings: AppSettings | null): Promise<{ started: boolean; rule: string | null }> {
  const later = { started: false, rule: null };
  const outputDir = settings?.download.default_output_dir;
  if (!settings || !outputDir || settings.download.always_ask_path || /^(magnet|p2p):|\.torrent$/i.test(link)) return later;
  const info = await invoke<PlatformInfo>("detect_platform", { url: link });
  if (!info.supported || NEEDS_HOME.has(info.platform)) return later;
  const choice = startingChoice(
    parsePresets(localStorage.getItem(PRESETS_KEY)),
    settings.download.video_quality || "best",
    settings.last_download_options?.mode,
  );
  const [target, cookieSlug] = await Promise.all([
    applyRule(link, info.platform, { outputDir, quality: choice.quality }),
    savedAccounts(link).then(({ accounts }) => accounts[0]?.slug ?? null, () => null),
  ]);
  await invoke("download_from_url", {
    url: link,
    outputDir: target.outputDir,
    downloadMode: choice.mode === "auto" ? null : choice.mode,
    quality: target.quality,
    formatId: null,
    referer: null,
    cookieSlug,
  });
  return { started: true, rule: target.rule };
}
