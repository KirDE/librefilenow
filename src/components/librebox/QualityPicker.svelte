<script lang="ts">
  import { t } from "$lib/i18n";

  let {
    selectedQuality = $bindable("best"),
    selectedFormatId,
    availableHeights = null as number[] | null,
    hasAudioOnly = false,
  } = $props();

  // Full ordered list of resolution options (label, yt-dlp quality value, height for filtering)
  const RESOLUTION_OPTIONS = [
    { value: "best", key: "librebox.quality_best", height: Infinity },
    { value: "2160p", key: "librebox.quality_2160p", height: 2160 },
    { value: "1440p", key: "librebox.quality_1440p", height: 1440 },
    { value: "1080p", key: "librebox.quality_1080p", height: 1080 },
    { value: "720p", key: "librebox.quality_720p", height: 720 },
    { value: "480p", key: "librebox.quality_480p", height: 480 },
    { value: "360p", key: "librebox.quality_360p", height: 360 },
  ];

  let visibleOptions = $derived.by(() => {
    if (!availableHeights) {
      return RESOLUTION_OPTIONS;
    }
    return RESOLUTION_OPTIONS.filter(o => {
      if (o.height === Infinity || o.value === selectedQuality) return true;
      return availableHeights!.some(h => h === o.height);
    });
  });

  // i18n keys that may not exist yet — provide a fallback label
  function qualityLabel(value: string, key: string): string {
    const translated = $t(key);
    // If no translation key exists (e.g. 2160p, 1440p), build a label from value
    if (translated === key) return value;
    return translated;
  }
</script>

{#if !selectedFormatId}
  <div class="field" role="group" aria-label={$t('librebox.quality') as string}>
    <span class="field-label">{$t('librebox.quality')}</span>
    <div class="choices">
      {#each visibleOptions as q (q.value)}
        <button type="button" class="btn btn-pill" class:active={selectedQuality === q.value} aria-pressed={selectedQuality === q.value} onclick={() => { selectedQuality = q.value; }}>
          {qualityLabel(q.value, q.key)}
        </button>
      {/each}
      {#if hasAudioOnly}
        <button type="button" class="btn btn-pill" class:active={selectedQuality === "audio"} aria-pressed={selectedQuality === "audio"} onclick={() => { selectedQuality = "audio"; }}>
          {$t('librebox.quality_audio')}
        </button>
      {/if}
    </div>
    {#if availableHeights}
      <span class="field-hint">{$t('librebox.quality_from_formats')}</span>
    {/if}
  </div>
{/if}

<style>
  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
</style>
