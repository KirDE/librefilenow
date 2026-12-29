import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { updateSettings, getSettings } from "$lib/stores/settings-store.svelte";
import { loadTranslations, locale, t } from "$lib/i18n";
import { syncTrayLabels } from "$lib/tray-labels";
import { showToast } from "$lib/stores/toast-store.svelte";
import { get } from "svelte/store";

export async function chooseCookieFile() {
  const selected = await open({
    title: "Select cookies.txt file",
    filters: [{ name: "Cookies", extensions: ["txt"] }],
    multiple: false,
  });
  if (selected && typeof selected === "string") {
    await updateSettings({ download: { cookie_file: selected } });
  }
}

export async function chooseFolder() {
  const tt = get(t);
  const selected = await open({
    directory: true,
    title: tt("settings.download.default_output_dir") as string,
  });
  if (selected) {
    await updateSettings({ download: { default_output_dir: selected } });
  }
}

export async function changeTheme(value: string) {
  await updateSettings({ appearance: { theme: value } });
}

export async function changeLanguage(e: Event) {
  const value = (e.target as HTMLSelectElement).value;
  await updateSettings({ appearance: { language: value } });
  await loadTranslations(value, "/settings");
  locale.set(value);
  await syncTrayLabels();
}

export async function toggleBool(section: string, key: string, current: boolean) {
  await updateSettings({ [section]: { [key]: !current } });
}

export async function changeNumber(section: string, key: string, e: Event) {
  const value = parseInt((e.target as HTMLInputElement).value, 10);
  if (!isNaN(value) && value > 0) {
    await updateSettings({ [section]: { [key]: value } });
    if (key === "max_concurrent_downloads") {
      try {
        await invoke("update_max_concurrent", { max: value });
      } catch {}
    }
  }
}

export async function changeQuality(e: Event) {
  const value = (e.target as HTMLSelectElement).value;
  await updateSettings({ download: { video_quality: value } });
}

export type DependencyStatus = {
  name: string;
  installed: boolean;
  version: string | null;
  /** "managed" | "system" | "flatpak" | "missing" */
  source: string;
  path: string | null;
  outdated: boolean;
};

export async function loadDeps(): Promise<DependencyStatus[]> {
  try {
    return await invoke<DependencyStatus[]>("check_dependencies");
  } catch {
    return [];
  }
}

export async function installDep(name: string): Promise<void> {
  const tt = get(t);
  try {
    await invoke("install_dependency", { name });
  } catch (e: any) {
    showToast("error", typeof e === "string" ? e : e.message ?? (tt("common.error") as string));
    throw e;
  }
}

export { getSettings, updateSettings };
