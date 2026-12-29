<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { open } from "@tauri-apps/plugin-dialog";
  import { t } from "$lib/i18n";
  import { getSettings, updateSettings } from "$lib/stores/settings-store.svelte";

  let {
    selectedOutputDir = $bindable<string>(""),
  } = $props();

  let settings = $derived(getSettings());
  let savedDirs = $derived(settings?.download.saved_output_dirs ?? []);
  let defaultDir = $derived(settings?.download.default_output_dir ?? "");

  let isDropdownOpen = $state(false);
  let mutating = $state(false);
  let pendingWrites = 0;
  let writeChain: Promise<void> = Promise.resolve();

  function enqueueSavedDirsUpdate(mutator: (dirs: string[]) => string[]) {
    pendingWrites += 1;
    mutating = true;
    const run = writeChain
      .then(async () => {
        const current = getSettings()?.download.saved_output_dirs ?? [];
        const next = mutator(current);
        if (next.length === current.length && next.every((dir, i) => dir === current[i])) {
          return;
        }
        await updateSettings({ download: { saved_output_dirs: next } });
      })
      .finally(() => {
        pendingWrites -= 1;
        if (pendingWrites === 0) mutating = false;
      });
    writeChain = run.catch(() => {});
    return run;
  }

  async function handleBrowse() {
    isDropdownOpen = false;
    const picked = await open({
      directory: true,
      title: $t("settings.download.choose_folder"),
    });
    if (!picked || typeof picked !== "string") return;

    selectedOutputDir = picked;

    if (picked === defaultDir) return;
    await enqueueSavedDirsUpdate((dirs) =>
      dirs.includes(picked) ? dirs : [...dirs, picked],
    );
  }

  function pickDir(path: string) {
    selectedOutputDir = path;
    isDropdownOpen = false;
  }

  async function removeDir(e: MouseEvent, path: string) {
    e.stopPropagation();
    if (selectedOutputDir === path) {
      selectedOutputDir = defaultDir;
    }
    await enqueueSavedDirsUpdate((dirs) => dirs.filter((d) => d !== path));
  }
</script>

<div class="field">
  <span class="field-label">{$t('settings.download.section_output')}</span>
  <div class="picker">
  <button
    type="button"
    class="trigger"
    onclick={() => { isDropdownOpen = !isDropdownOpen; }}
    aria-haspopup="listbox"
    aria-expanded={isDropdownOpen}
  >
    <LineIcon name="folder" size={16} />
    <span class="value path" title={selectedOutputDir || defaultDir}>{selectedOutputDir || defaultDir}</span>
    <LineIcon name="chevronDown" size={16} />
  </button>

  {#if isDropdownOpen}
    <ul class="popover options" role="listbox">
      <li>
        <button
          type="button"
          class="option"
          class:active={selectedOutputDir === defaultDir || !selectedOutputDir}
          role="option"
          aria-selected={selectedOutputDir === defaultDir || !selectedOutputDir}
          onclick={() => pickDir(defaultDir)}
        >
          <span class="alias">{$t('settings.download.default_output_dir')}</span>
          <span class="meta path" title={defaultDir}>{defaultDir}</span>
        </button>
      </li>

      {#each savedDirs as dir}
        <li>
          <button
            type="button"
            class="option"
            class:active={selectedOutputDir === dir}
            role="option"
            aria-selected={selectedOutputDir === dir}
            onclick={() => pickDir(dir)}
          >
            <span class="meta path" title={dir}>{dir}</span>
          </button>
          <button
            type="button"
            class="btn btn-icon"
            onclick={(e) => removeDir(e, dir)}
            disabled={mutating}
            aria-label={$t("settings.download.remove_saved_dir")}
            title={$t("settings.download.remove_saved_dir")}
          >
            <LineIcon name="close" size={14} />
          </button>
        </li>
      {/each}

      <li>
        <button
          type="button"
          class="option"
          role="option"
          aria-selected="false"
          disabled={mutating}
          onclick={handleBrowse}
        >
          <span class="alias">{$t('settings.download.choose_folder')}...</span>
        </button>
      </li>
    </ul>
  {/if}
</div>
</div>

<style>
  .picker {
    position: relative;
  }

  .trigger {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    min-height: 36px;
    padding: 0 var(--space-3);
    border: 1px solid var(--input-border);
    border-radius: var(--radius-sm);
    background: none;
    color: var(--text);
    font-size: var(--text-base);
    text-align: start;
    cursor: pointer;
  }

  .trigger:hover {
    background: var(--fill-1);
  }

  .trigger:focus-visible,
  .option:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 1px;
  }

  .value,
  .meta {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .value {
    flex: 1;
  }

  .options {
    position: absolute;
    inset-inline: 0;
    inset-block-start: calc(100% + 4px);
    z-index: 30;
    max-height: 250px;
    margin: 0;
    overflow-y: auto;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
  }

  .option {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: flex-start;
    min-width: 0;
    min-height: 40px;
    justify-content: center;
    padding: var(--space-1) var(--space-3);
    border: none;
    border-radius: var(--radius-sm);
    background: none;
    color: var(--text);
    font-size: var(--text-base);
    text-align: start;
    cursor: pointer;
  }

  .option:hover {
    background: var(--fill-1);
  }

  .option.active {
    background: var(--accent-soft);
  }

  .meta {
    max-width: 100%;
    font-size: var(--text-sm);
    color: var(--text-muted);
  }

  .path {
    font-family: var(--font-mono);
    font-size: var(--text-sm);
  }
</style>
