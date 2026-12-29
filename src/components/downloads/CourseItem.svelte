<script lang="ts">
  /** One course in the queue. */
  import LineIcon from "$components/icons/LineIcon.svelte";
  import DownloadLog from "$components/download/DownloadLog.svelte";
  import SpeedLine from "$components/download/SpeedLine.svelte";
  import RootCauseHint from "$components/downloads/RootCauseHint.svelte";
  import { formatBytes, formatSpeed, type CourseDownloadItem } from "$lib/stores/download-store.svelte";
  import { t } from "$lib/i18n";

  let { item, onCancel }: { item: CourseDownloadItem; onCancel: (id: number) => void } = $props();

  let detailsOpen = $state(false);
</script>

<article class="course">
  <div class="course-top">
    <h3>{item.name}</h3>
    <strong>{Math.round(Math.max(0, item.percent))}%</strong>
    {#if item.status === "downloading"}
      <button type="button" class="btn btn-icon" onclick={() => onCancel(item.id)} aria-label={$t("downloads.cancel")} title={$t("downloads.cancel")}>
        <LineIcon name="close" size={18} />
      </button>
    {/if}
  </div>
  <div class="progress"><div class="progress-fill" style:width="{Math.min(100, Math.max(0, item.percent))}%"></div></div>
  <p>
    {#if item.status !== "downloading"}<span>{$t(`downloads.status.${item.status}`)}</span>{/if}
    {#if item.status === "downloading"}
      {#if item.currentModule}<span>{item.currentModule}, {item.currentPage}</span>{/if}
      {#if item.totalPages > 0}
        <span>{$t("downloads.page_progress", { current: item.completedPages, total: item.totalPages })}</span>
        <span>{$t("downloads.module_progress", { current: item.currentModuleIndex, total: item.totalModules })}</span>
      {/if}
      {#if item.speed > 0}<span dir="ltr"><SpeedLine id={item.id} updatedAt={item.lastUpdateAt} /> {formatSpeed(item.speed)}</span>{/if}
    {/if}
    {#if item.bytesDownloaded > 0}<span dir="ltr">{formatBytes(item.bytesDownloaded)}</span>{/if}
    {#if item.status !== "queued"}
      <button type="button" class="disclose" aria-expanded={detailsOpen} onclick={() => (detailsOpen = !detailsOpen)}>
        {$t(detailsOpen ? "downloads.hide_details" : "downloads.details")}
      </button>
    {/if}
  </p>
  {#if item.status === "error" && item.error}
    <RootCauseHint error={item.error} />
  {/if}
  {#if detailsOpen}
    <DownloadLog id={item.id} live={item.status === "downloading"} />
  {/if}
</article>

<style>
  .course {
    padding-block: var(--space-5);
    border-top: var(--hairline) solid var(--separator);
  }

  .course-top {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin-block-end: var(--space-2);
  }

  .course h3 {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: var(--text-xl);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  .course strong {
    font-family: var(--font-display);
    font-size: var(--text-3xl);
    line-height: 1;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
  }

  .course p {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-4);
    margin: var(--space-2) 0;
    font-size: var(--text-base);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .disclose {
    min-height: 28px;
    margin-block: -4px;
    padding: 0;
    border: none;
    background: none;
    color: var(--accent-hi);
    font: inherit;
    font-weight: 500;
    cursor: pointer;
  }

  .disclose:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .disclose:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 2px;
  }
</style>
