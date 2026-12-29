<script lang="ts">
  import HalftoneField from "$components/home/HalftoneField.svelte";
  import type { HalftoneScene } from "$lib/home/halftone";
  import { invoke } from "@tauri-apps/api/core";
  import { open } from "@tauri-apps/plugin-dialog";
  import { t, locale, loadTranslations } from "$lib/i18n";
  import { syncTrayLabels } from "$lib/tray-labels";
  import { getSettings, updateSettings } from "$lib/stores/settings-store.svelte";
  import { completeOnboarding } from "$lib/stores/onboarding-store.svelte";
  import { refreshYtdlpStatus } from "$lib/stores/dependency-store.svelte";

  type DependencyStatus = {
    name: string;
    installed: boolean;
    version: string | null;
  };

  const TOTAL_STEPS = 3;
  const ENGINE_DEPS = new Set(["yt-dlp", "ffmpeg"]);

  const LANGUAGES: [string, string][] = [
    ["en", "English"],
    ["pt", "Português"],
    ["es", "Español"],
    ["ru", "Русский"],
    ["zh", "中文"],
    ["zh-TW", "繁體中文"],
    ["ja", "日本語"],
    ["it", "Italiano"],
    ["fr", "Français"],
    ["el", "Ελληνικά"],
    ["fa", "فارسی"],
    ["lo", "ລາວ"],
  ];

  const ARROW: HalftoneScene = { kind: "idle", glyph: "arrow", progress: 0 };

  let band = $state<HTMLElement | null>(null);
  let step = $state(1);
  let dialogEl = $state<HTMLDialogElement | null>(null);
  let deps = $state<DependencyStatus[]>([]);
  let depsLoaded = $state(false);
  let installingDep = $state<string | null>(null);
  let settings = $derived(getSettings());

  let missingDeps = $derived(deps.filter((d) => !d.installed));
  let allInstalled = $derived(depsLoaded && missingDeps.length === 0);
  let progress = $derived(Math.round((step / TOTAL_STEPS) * 100));

  $effect(() => {
    if (dialogEl && !dialogEl.open) {
      dialogEl.showModal();
    }
  });

  $effect(() => {
    if (step === 2) {
      loadDeps();
    }
  });

  async function loadDeps() {
    try {
      const all = await invoke<DependencyStatus[]>("check_dependencies");
      deps = all.filter((d) => ENGINE_DEPS.has(d.name));
      depsLoaded = true;
    } catch {}
  }

  async function handleInstallDep(name: string) {
    installingDep = name;
    try {
      await invoke("install_dependency", { name });
      await loadDeps();
      await refreshYtdlpStatus();
    } catch {} finally {
      installingDep = null;
    }
  }

  async function handleInstallAll() {
    for (const dep of missingDeps) {
      await handleInstallDep(dep.name);
    }
  }

  async function changeLanguage(e: Event) {
    const value = (e.target as HTMLSelectElement).value;
    await updateSettings({ appearance: { language: value } });
    await loadTranslations(value, "/");
    locale.set(value);
    await syncTrayLabels();
  }

  async function chooseFolder() {
    const selected = await open({
      directory: true,
      title: $t("onboarding.folder_title"),
    });
    if (selected) {
      await updateSettings({ download: { default_output_dir: selected } });
    }
  }

  function next() {
    if (step < TOTAL_STEPS) step++;
  }

  function back() {
    if (step > 1) step--;
  }

  async function finish() {
    await completeOnboarding();
  }

  async function skip() {
    await completeOnboarding();
  }
</script>

<dialog bind:this={dialogEl} class="sheet" aria-labelledby="onboarding-title" oncancel={(e) => e.preventDefault()}>
  <div class="sheet-content wizard">
    <div class="band" aria-hidden="true">
      <HalftoneField scene={ARROW} slot={band} />
      <div class="mark" bind:this={band}></div>
    </div>
    <div class="wizard-head">
      <span class="steps" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={$t("onboarding.step_of", { current: step, total: TOTAL_STEPS })}>
        {$t("onboarding.step_of", { current: step, total: TOTAL_STEPS })}
      </span>
      <button type="button" class="btn btn-ghost" onclick={skip}>{$t("onboarding.skip")}</button>
    </div>

    <div class="sheet-body">
      {#if step === 1}
        <h2 id="onboarding-title">{$t("onboarding.welcome_title")}</h2>
        <p>{$t("onboarding.welcome_desc")}</p>
        <div class="sheet-list">
          <label class="row" for="onboarding-language">
            <span>{$t("onboarding.language_label")}</span>
            <select id="onboarding-language" class="input" value={settings?.appearance.language || $locale || "en"} onchange={changeLanguage}>
              {#each LANGUAGES as [code, name] (code)}
                <option value={code}>{name}</option>
              {/each}
            </select>
          </label>
          <div class="row">
            <span>{$t("onboarding.theme_label")}</span>
            <div class="segmented" role="radiogroup" aria-label={$t("onboarding.theme_label")}>
              {#each [["system", "onboarding.theme_system"], ["light", "onboarding.theme_light"], ["dark", "onboarding.theme_dark"]] as [id, key] (id)}
                <button
                  type="button"
                  class="segmented-btn"
                  class:active={(settings?.appearance.theme ?? "system") === id}
                  role="radio"
                  aria-checked={(settings?.appearance.theme ?? "system") === id}
                  onclick={() => updateSettings({ appearance: { theme: id } })}
                >{$t(key)}</button>
              {/each}
            </div>
          </div>
        </div>
      {:else if step === 2}
        <h2 id="onboarding-title">{$t("onboarding.deps_title")}</h2>
        <p>{$t("onboarding.deps_desc")}</p>
        <div class="sheet-list">
          {#each deps as dep (dep.name)}
            <div class="row">
              <span class="mono">{dep.name}</span>
              {#if installingDep === dep.name}
                <span class="spinner"></span>
              {:else if dep.installed}
                <span class="installed">{dep.version ? dep.version : $t("settings.dependencies.status_installed")}</span>
              {:else}
                <button type="button" class="btn" onclick={() => handleInstallDep(dep.name)}>{$t("settings.dependencies.install")}</button>
              {/if}
            </div>
          {/each}
          {#if !depsLoaded}
            <div class="row"><span class="spinner"></span></div>
          {/if}
        </div>
        {#if allInstalled}
          <p>{$t("onboarding.deps_ready")}</p>
        {:else if missingDeps.length > 0 && installingDep === null}
          <button type="button" class="btn btn-primary btn-lg" onclick={handleInstallAll}>{$t("onboarding.deps_install_all")}</button>
        {/if}
      {:else}
        <h2 id="onboarding-title">{$t("onboarding.done_title")}</h2>
        <p>{$t("onboarding.done_desc")}</p>
        {#if settings}
          <div class="sheet-list">
            <div class="row">
              <span class="folder">
                <span>{$t("onboarding.folder_current")}</span>
                <span class="mono" title={settings.download.default_output_dir}>{settings.download.default_output_dir}</span>
              </span>
              <button type="button" class="btn" onclick={chooseFolder}>{$t("onboarding.folder_change")}</button>
            </div>
          </div>
        {/if}
        <p>{$t("onboarding.more_later")}</p>
      {/if}
    </div>

    <footer class="sheet-foot">
      {#if step > 1}
        <button type="button" class="btn btn-lg back" onclick={back}>{$t("onboarding.back")}</button>
      {/if}
      {#if step < TOTAL_STEPS}
        <button type="button" class="btn btn-lg" class:btn-primary={!(step === 2 && missingDeps.length > 0)} onclick={next}>{$t("onboarding.next")}</button>
      {:else}
        <button type="button" class="btn btn-primary btn-lg" onclick={finish}>{$t("onboarding.finish")}</button>
      {/if}
    </footer>
  </div>
</dialog>

<style>
  .wizard {
    min-height: min(500px, 84vh);
  }

  .band {
    position: relative;
    height: 150px;
    flex-shrink: 0;
    overflow: hidden;
  }

  .mark {
    position: absolute;
    inset-block: var(--space-3) var(--space-2);
    inset-inline-end: var(--space-5);
    width: 120px;
  }

  .wizard-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-2) var(--space-3) 0 var(--space-5);
  }

  .steps {
    font-size: var(--text-base);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .sheet-body {
    flex: 1;
  }

  h2 {
    margin: 0;
    font-size: var(--text-display);
    line-height: var(--leading-display);
    font-weight: 750;
    letter-spacing: -0.03em;
    color: var(--text);
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 52px;
    font-size: var(--text-md);
  }

  .row .input {
    width: auto;
    max-width: 200px;
  }

  .mono {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--font-mono);
    font-size: var(--text-base);
  }

  .installed {
    font-size: var(--text-base);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .folder {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding-block: var(--space-2);
  }

  .back {
    margin-inline-end: auto;
  }
</style>
