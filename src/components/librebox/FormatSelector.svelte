<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { t } from "$lib/i18n";

  type FormatInfo = {
    format_id: string;
    ext: string;
    resolution: string | null;
    width: number | null;
    height: number | null;
    fps: number | null;
    vcodec: string | null;
    acodec: string | null;
    filesize: number | null;
    filesize_is_estimate?: boolean;
    tbr: number | null;
    has_video: boolean;
    has_audio: boolean;
    format_note: string | null;
    audio_language?: string | null;
  };

  let {
    platform,
    isPlaylist = false,
    formats = $bindable([]),
    selectedFormatId = $bindable<string | null>(null),
    loadingFormats = false,
    formatError = null as string | null,
    onLoadFormats,
    onSelectFormat,
    onClearFormat,
    onPresetBest,
    onPresetMusic,
  } = $props();

  function formatFilesize(bytes: number | null, isEstimate = false): string {
    if (bytes === null) return "—";
    // O `~` é um contrato com o usuário: número sem til é o que o site
    // informou; com til, foi calculado por bitrate × duração.
    const prefix = isEstimate ? "~" : "";
    if (bytes < 1024) return `${prefix}${bytes} B`;
    if (bytes < 1024 * 1024) return `${prefix}${(bytes / 1024).toFixed(0)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${prefix}${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${prefix}${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  const languageNames =
    typeof Intl !== "undefined" && "DisplayNames" in Intl
      ? new Intl.DisplayNames(undefined, { type: "language" })
      : null;

  function formatAudioLanguage(code: string | null | undefined): string | null {
    if (!code) return null;
    try {
      return languageNames?.of(code) ?? code;
    } catch {
      return code;
    }
  }

  function formatCodec(codec: string | null): string {
    if (!codec || codec === "none") return "—";
    return codec.split(".")[0];
  }

  type Preset = "best" | "music" | "custom" | null;
  let activePreset = $state<Preset>(null);

  let bestVA = $derived([...formats].reverse().find(f => f.has_video && f.has_audio) ?? null);
  let bestAudio = $derived([...formats].reverse().find(f => f.has_audio && !f.has_video) ?? null);
  let bestVideo = $derived([...formats].reverse().find(f => f.has_video && !f.has_audio) ?? null);

  let hasMusicPreset = $derived(bestAudio !== null);

  let selectedFormatLabel = $derived.by(() => {
    if (!selectedFormatId) return null;
    const f = formats.find(fmt => fmt.format_id === selectedFormatId);
    if (!f) return selectedFormatId;
    const parts: string[] = [];
    if (f.resolution) parts.push(f.resolution);
    parts.push(f.ext);
    if (f.has_video && f.has_audio) parts.push("V+A");
    else if (f.has_video) parts.push("V");
    else if (f.has_audio) parts.push("A");
    return parts.join(", ");
  });

  function isYtdlpPlatform(p: string): boolean {
    return !["hotmart", "telegram", "udemy", "unknown"].includes(p);
  }

  function applyBest() {
    activePreset = "best";
    if (selectedFormatId) onClearFormat();
    onPresetBest?.();
  }

  function applyMusic() {
    activePreset = "music";
    if (selectedFormatId) onClearFormat();
    onPresetMusic?.();
  }

  function toggleCustom() {
    activePreset = activePreset === "custom" ? null : "custom";
    if (selectedFormatId) onClearFormat();
  }

  $effect(() => {
    if (!formats.length) {
      activePreset = null;
    }
  });
</script>

{#if isYtdlpPlatform(platform) && isPlaylist}
  <div class="field-hint">
    {$t('librebox.formats_playlist_note')}
  </div>
{:else if isYtdlpPlatform(platform)}
  <button
    type="button"
    class="btn toggle"
    onclick={onLoadFormats}
    disabled={loadingFormats}
  >
    {#if loadingFormats}
      <span class="spinner" aria-hidden="true"></span>
    {/if}
    {#if loadingFormats}
      {$t('librebox.view_formats')}...
    {:else if formats.length > 0}
      {$t('librebox.hide_formats')}
    {:else}
      {$t('librebox.view_formats')}
    {/if}
  </button>

  {#if formatError && formats.length === 0}
    <div class="notice notice-danger" role="alert">
      <span class="notice-body">{formatError}</span>
      <button type="button" class="btn" onclick={onLoadFormats}>
        {$t('librebox.retry')}
      </button>
    </div>
  {/if}

  {#if formats.length > 0}
    <div class="formats-panel">
      <div class="segmented segmented-lg" role="radiogroup" aria-label={$t('librebox.formats_presets_label')}>
        {#if bestVA || bestVideo}
          <button
            type="button"
            class="segmented-btn"
            class:active={activePreset === "best"}
            onclick={applyBest}
            role="radio"
            aria-checked={activePreset === "best"}
          >
            <span>{$t('librebox.preset_best')}</span>
          </button>
        {/if}
        {#if hasMusicPreset}
          <button
            type="button"
            class="segmented-btn"
            class:active={activePreset === "music"}
            onclick={applyMusic}
            role="radio"
            aria-checked={activePreset === "music"}
          >
            <span>{$t('librebox.preset_music')}</span>
          </button>
        {/if}
        <button
          type="button"
          class="segmented-btn"
          class:active={activePreset === "custom"}
          onclick={toggleCustom}
          role="radio"
          aria-checked={activePreset === "custom"}
        >
          <span>{$t('librebox.preset_custom')}</span>
        </button>
      </div>

      {#if selectedFormatId}
        <div class="format-selected">
          <span class="format-selected-label">{selectedFormatLabel}</span>
          <button class="btn btn-icon" onclick={() => { onClearFormat(); activePreset = null; }} aria-label={$t('common.close')}>
            <LineIcon name="close" size={16} />
          </button>
        </div>
      {:else}
        <span class="field-hint">{$t('librebox.formats_merge_note')}</span>
      {/if}

      {#if activePreset === "custom"}
        <div class="formats-list">
          <div class="format-header">
            <span>ID</span>
            <span>{$t('librebox.fmt_type')}</span>
            <span>{$t('librebox.fmt_quality')}</span>
            <span>{$t('librebox.fmt_streams')}</span>
            <span>{$t('librebox.fmt_video')}</span>
            <span>{$t('librebox.fmt_audio')}</span>
            <span>{$t('librebox.fmt_size')}</span>
            <span>{$t('librebox.fmt_speed')}</span>
          </div>
          {#each formats as fmt (fmt.format_id)}
            <button
              class="format-row"
              class:format-row-selected={selectedFormatId === fmt.format_id}
              onclick={() => onSelectFormat(fmt.format_id)}
            >
              <span class="format-id">{fmt.format_id}</span>
              <span class="format-ext">{fmt.ext}</span>
              <span class="format-res">{fmt.resolution ?? ""}</span>
              <span class="format-codec">
                {#if fmt.has_video && fmt.has_audio}
                  V+A
                {:else if fmt.has_video}
                  V
                {:else if fmt.has_audio}
                  A
                {:else}
                  {""}
                {/if}
              </span>
              <span class="format-vcodec">{formatCodec(fmt.vcodec)}</span>
              <span class="format-acodec">
                {formatCodec(fmt.acodec)}{#if formatAudioLanguage(fmt.audio_language)}<span class="format-lang">, {formatAudioLanguage(fmt.audio_language)}</span>{/if}
              </span>
              <span class="format-size">{formatFilesize(fmt.filesize, fmt.filesize_is_estimate)}</span>
              {#if fmt.tbr}
                <span class="format-tbr">{fmt.tbr.toFixed(0)}k</span>
              {:else}
                <span class="format-tbr"></span>
              {/if}
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
{/if}

<style>
  .toggle {
    align-self: flex-start;
  }

  .formats-panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .format-selected {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    font-size: var(--text-base);
    font-weight: 600;
  }

  .formats-list {
    max-height: 280px;
    overflow: auto;
    border-block: var(--hairline) solid var(--separator);
  }

  .format-header,
  .format-row {
    display: grid;
    grid-template-columns: 48px 48px 84px 48px 68px 84px 76px 52px;
    align-items: center;
    gap: var(--space-1);
    min-width: 540px;
    font-size: var(--text-sm);
    text-align: start;
    font-variant-numeric: tabular-nums;
  }

  .format-header {
    position: sticky;
    inset-block-start: 0;
    padding-block: var(--space-2);
    background: var(--bg);
    color: var(--text-muted);
  }

  .format-row {
    width: 100%;
    min-height: 32px;
    padding: 0;
    border: none;
    border-top: var(--hairline) solid var(--separator);
    border-radius: 0;
    background: none;
    color: var(--text-muted);
    cursor: pointer;
  }

  .format-row:hover {
    background: var(--fill-1);
  }

  .format-row-selected {
    background: var(--accent-soft);
    color: var(--text);
  }

  .format-row:focus-visible {
    outline: var(--focus-ring);
    outline-offset: -2px;
  }

  .format-id,
  .format-res {
    color: var(--text);
    font-weight: 600;
  }
</style>
