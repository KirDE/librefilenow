<script lang="ts">
  import { page } from "$app/state";
  import { goto } from "$app/navigation";
  import { t } from "$lib/i18n";
  import {
    getDownloads,
    type DownloadItem,
  } from "$lib/stores/download-store.svelte";
  import { aggregateProgress } from "$lib/home/scene";
  import { pluralKey } from "$lib/home/plural";
  import { formatBytes, formatSpeed, formatEta } from "$lib/download-format";

  const downloadsMap = $derived(getDownloads());

  const activeItems = $derived(
    [...downloadsMap.values()].filter((item) => item.status === "downloading" || item.status === "seeding"),
  );

  const visible = $derived(activeItems.length > 0 && page.url.pathname !== "/downloads");

  const progress = $derived(
    aggregateProgress(
      activeItems.map((item) => ({
        status: item.status,
        percent: item.percent,
        downloadedBytes: item.kind === "generic" ? item.downloadedBytes : undefined,
        totalBytes: item.kind === "generic" ? item.totalBytes : undefined,
      })),
    ),
  );

  const waiting = $derived(
    progress <= 0 && activeItems.some((item) => item.status === "downloading"),
  );

  const totalSpeed = $derived.by(() => {
    let bps = 0;
    for (const item of activeItems) {
      bps += item.speed || 0;
    }
    return bps;
  });

  const bytesSummary = $derived.by(() => {
    let downloaded = 0;
    let total = 0;
    let allKnown = activeItems.length > 0;
    for (const item of activeItems) {
      if (item.kind === "generic") {
        downloaded += item.downloadedBytes || 0;
        if (item.totalBytes && item.totalBytes > 0) {
          total += item.totalBytes;
        } else {
          allKnown = false;
        }
      } else {
        downloaded += item.bytesDownloaded || 0;
        allKnown = false;
      }
    }
    if (allKnown && total > 0) {
      return `${formatBytes(downloaded)} / ${formatBytes(total)}`;
    }
    return `${formatBytes(downloaded)}`;
  });

  const primaryEta = $derived.by(() => {
    for (const item of activeItems) {
      if (item.kind === "generic" && item.etaSeconds && item.etaSeconds > 0) {
        return formatEta(item.etaSeconds);
      }
    }
    return "";
  });
</script>

{#if visible}
  <section class="bar" aria-label={$t("downloads.active_label") as string}>
    <div class="track" class:waiting aria-hidden="true">
      <span style:transform={waiting ? undefined : `scaleX(${progress})`}></span>
    </div>
    <strong class="percent">{waiting ? "…" : `${Math.round(progress * 100)}%`}</strong>
    <span class="count">{$t(pluralKey("downloads.running_count", activeItems.length), { count: activeItems.length })}</span>
    <span class="detail" dir="ltr">{bytesSummary}</span>
    <span class="detail" dir="ltr">{formatSpeed(totalSpeed)}</span>
    {#if primaryEta}
      <span class="detail">{$t("downloads.eta_left", { eta: primaryEta })}</span>
    {/if}
    <button type="button" class="btn" onclick={() => goto("/downloads")}>{$t("downloads.view_downloads")}</button>
  </section>
{/if}

<style>
  .bar {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-5);
    min-height: 52px;
    padding-inline: var(--space-5);
    background: var(--sheet, var(--pane-bg));
    font-size: var(--text-base);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .track {
    position: absolute;
    inset-inline: 0;
    inset-block-start: 0;
    height: 3px;
    background: var(--fill-2);
    overflow: hidden;
  }

  .track span {
    display: block;
    height: 100%;
    background: var(--progress);
    transform-origin: 0 50%;
    transition: transform var(--duration-slow) var(--ease-out);
  }

  :global([dir="rtl"]) .track span {
    transform-origin: 100% 50%;
  }

  .waiting span {
    width: 30%;
    animation: wait 1.2s var(--ease-in-out) infinite alternate;
  }

  @keyframes wait {
    to {
      transform: translateX(233%);
    }
  }

  .percent {
    font-family: var(--font-display);
    font-size: var(--text-xl);
    font-weight: 750;
    letter-spacing: var(--track-tight);
  }

  .count {
    font-weight: 550;
    margin-inline-start: calc(-1 * var(--space-2));
  }

  .detail {
    color: var(--text-muted);
  }

  .btn {
    margin-inline-start: auto;
  }

  @media (max-width: 760px) {
    .bar {
      gap: var(--space-4);
      padding-inline: var(--space-4);
    }

    .detail {
      display: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .waiting span {
      animation: none;
      width: 100%;
    }
  }
</style>
