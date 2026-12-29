<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { open as openExternal } from "@tauri-apps/plugin-shell";
  import { t } from "$lib/i18n";

  type CardDownloadStatus = "idle" | "downloading" | "complete" | "error";

  type CourseCardProps = {
    name: string;
    price: string;
    imageUrl?: string;
    externalPlatform?: boolean;
    externalUrl?: string;
    downloadStatus?: CardDownloadStatus;
    downloadPercent?: number;
    onDownload: () => void;
    onChooseSections?: () => void;
  };

  let {
    name,
    price,
    imageUrl,
    externalPlatform = false,
    externalUrl,
    downloadStatus = "idle",
    downloadPercent = 0,
    onDownload,
    onChooseSections,
  }: CourseCardProps = $props();

  const LABEL: Record<CardDownloadStatus, string> = {
    idle: "hotmart.download_btn",
    downloading: "hotmart.cancel_download",
    complete: "hotmart.downloaded",
    error: "hotmart.download_retry",
  };

  let isDisabled = $derived(downloadStatus === "complete");

  function handleClick() {
    if (isDisabled) return;
    onDownload();
  }
</script>

<article>
  <div class="art">
    {#if imageUrl}
      <img src={imageUrl} alt="" loading="lazy" />
    {:else}
      <LineIcon name="courses" size={26} />
    {/if}
  </div>

  <div class="body">
    <h2 title={name}>{name}</h2>
    {#if price && price !== "—"}<p>{price}</p>{/if}
    {#if externalPlatform}<p>{$t("hotmart.external_platform")}. {$t("hotmart.external_platform_hint")}</p>{/if}
    {#if downloadStatus === "downloading"}
      <div class="progress" role="progressbar" aria-valuenow={Math.round(downloadPercent)} aria-valuemin="0" aria-valuemax="100" aria-label={name}>
        <div class="progress-fill" style:width="{downloadPercent}%"></div>
      </div>
    {/if}
  </div>

  <div class="actions">
    {#if externalPlatform}
      <button type="button" class="btn" disabled={!externalUrl} onclick={() => externalUrl && openExternal(externalUrl)}>{$t(externalUrl ? "hotmart.open_external" : "hotmart.unavailable")}</button>
    {:else}
      {#if onChooseSections && downloadStatus === "idle"}
        <button type="button" class="btn btn-ghost" onclick={onChooseSections}>{$t("courses.sections_choose")}</button>
      {/if}
      <button type="button" class="btn" disabled={isDisabled} onclick={handleClick}>{$t(LABEL[downloadStatus])}</button>
    {/if}
  </div>
</article>

<style>
  article {
    display: grid;
    grid-template-columns: 112px minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2) var(--space-4);
    padding-block: var(--space-3);
    border-bottom: var(--hairline) solid var(--separator);
  }

  .art {
    display: grid;
    place-items: center;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: var(--radius-sm);
    background: var(--accent-soft);
    color: var(--accent-hi);
  }

  .art img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .body {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  h2 {
    margin: 0;
    font-size: var(--text-lg);
    line-height: 1.25;
    font-weight: 700;
    letter-spacing: var(--track-tight);
    text-wrap: balance;
  }

  p {
    margin: 0;
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .actions {
    display: flex;
    gap: var(--space-2);
  }

  @media (max-width: 560px) {
    article {
      grid-template-columns: 88px minmax(0, 1fr);
    }

    .actions {
      grid-column: 2;
    }
  }
</style>
