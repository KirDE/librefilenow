<script lang="ts">
  /** One file in the queue: its name and progress first, everything else below. */
  import { tick } from "svelte";
  import LineIcon from "$components/icons/LineIcon.svelte";
  import DownloadPoster from "$components/download/DownloadPoster.svelte";
  import DownloadPhases from "$components/download/DownloadPhases.svelte";
  import DownloadLog from "$components/download/DownloadLog.svelte";
  import DownloadCommand from "$components/download/DownloadCommand.svelte";
  import SpeedLine from "$components/download/SpeedLine.svelte";
  import RootCauseHint from "$components/downloads/RootCauseHint.svelte";
  import type { LineIconName } from "$lib/icons/line-icons";
  import { menuItems, onMenuKey } from "$lib/a11y/keys";
  import { t } from "$lib/i18n";
  import { pluralKey } from "$lib/home/plural";
  import { platformDisplayName } from "$lib/platform-display-names";
  import { formatBytes, formatEta, formatSpeed } from "$lib/download-format";
  import { elapsed, isTransferPhase, plannedSize, rowStatusKey, streamSummary, isVideoFile } from "$lib/downloads/queue-item";
  import type { GenericDownloadItem } from "$lib/stores/download-store.svelte";

  type Action = { id: string; icon: LineIconName; label: string; run: () => void; danger?: boolean };

  let {
    item,
    clock,
    confirming = false,
    onPause,
    onResume,
    onCancel,
    onRetry,
    onRemove,
    onReveal,
    onReencode,
    onEditVideo,
    onDeleteFile,
  }: {
    item: GenericDownloadItem;
    clock: number;
    /** The remove button was pressed once and waits for the second press. */
    confirming?: boolean;
    onPause: (id: number) => void;
    onResume: (id: number) => void;
    onCancel: (id: number) => void;
    onRetry: (id: number) => void;
    onRemove: (id: number) => void;
    onReveal: (path: string) => void;
    onReencode: (path: string) => void;
    onEditVideo: (path: string) => void;
    onDeleteFile: (id: number) => void;
  } = $props();

  let live = $derived(item.status === "downloading" || item.status === "paused" || item.status === "seeding");
  let unknown = $derived(
    item.status === "downloading" && item.percent <= 0 && (!isTransferPhase(item.phase) || item.queueKind === "image"),
  );
  let percent = $derived(Math.min(100, Math.max(0, item.percent)));

  let quality = $derived.by(() => {
    const stream = streamSummary(item, $t("librebox.quality_audio") as string);
    if (stream) return stream;
    const q = item.quality?.toLowerCase();
    if (item.downloadMode === "audio" || q === "audio") return $t("librebox.quality_audio") as string;
    if (!q || !isVideoFile(item)) return null;
    return q === "best" || q === "highest" ? ($t("librebox.quality_best_short") as string) : item.quality;
  });

  /** What it is: site, author, quality and size, in that order. */
  let facts = $derived.by(() => {
    const site = !item.platform || item.platform.startsWith("generic") ? "Web" : platformDisplayName(item.platform);
    const out = [site];
    if (item.author) out.push(item.author);
    if (quality) out.push(quality);
    if (item.status === "complete") {
      const bytes = item.totalBytes ?? item.downloadedBytes;
      if (bytes) out.push(formatBytes(bytes));
      else if (item.fileCount) out.push($t(pluralKey("home.saved_count", item.fileCount), { count: item.fileCount }) as string);
    }
    return out.join(", ");
  });

  let statusKey = $derived(rowStatusKey(item));
  let waiting = $derived(item.status === "downloading" && (item.phase === "stalled" || item.phase === "waiting_rate_limit"));

  /** How it is going, only while it runs. */
  let speed = $derived(formatSpeed(item.speed));
  let numbers = $derived.by(() => {
    const out: string[] = [];
    if (!live) return out;
    if (item.status === "downloading" && !isTransferPhase(item.phase)) return out;
    if (item.fileCount) out.push($t(pluralKey("home.saved_count", item.fileCount), { count: item.fileCount }) as string);
    else if (item.downloadedBytes > 0) {
      const total = item.totalBytes ?? plannedSize(item);
      out.push(total ? `${formatBytes(item.downloadedBytes)} / ${formatBytes(total)}` : formatBytes(item.downloadedBytes));
    }
    if (item.status !== "paused" && item.speed > 0) {
      out.push(speed);
      const eta = formatEta(item.etaSeconds);
      if (eta) out.push($t("downloads.eta_left", { eta }) as string);
    }
    const time = item.status === "downloading" ? elapsed(item.startedAtMs, clock) : null;
    if (time) out.push($t("downloads.detail.elapsed", { time }) as string);
    return out;
  });

  let removeAction = $derived<Action>({
    id: "remove",
    icon: confirming ? "check" : "close",
    label: $t(confirming ? "downloads.confirm_remove" : "downloads.remove_from_list") as string,
    run: () => onRemove(item.id),
    danger: confirming,
  });

  let actions = $derived.by<Action[]>(() => {
    const path = item.filePath;
    const reveal: Action[] = path
      ? [{ id: "reveal", icon: "folder", label: $t("downloads.open_folder") as string, run: () => onReveal(path) }]
      : [];
    const cancel: Action = { id: "cancel", icon: "close", label: $t("downloads.cancel") as string, run: () => onCancel(item.id) };
    switch (item.status) {
      case "downloading":
        return item.canPause !== false && item.queueKind !== "image"
          ? [{ id: "pause", icon: "pause", label: $t("downloads.pause") as string, run: () => onPause(item.id) }, cancel]
          : [cancel];
      case "paused":
        return [{ id: "resume", icon: "play", label: $t("downloads.resume") as string, run: () => onResume(item.id) }, cancel];
      case "seeding":
        return [...reveal, { id: "stop", icon: "stop", label: $t("downloads.stop") as string, run: () => onRemove(item.id) }];
      case "queued":
        return [cancel];
      case "error":
        return [{ id: "retry", icon: "retry", label: $t("downloads.retry") as string, run: () => onRetry(item.id) }, removeAction];
      default:
        return [...reveal, removeAction];
    }
  });

  // Steps, log and command, for whoever wants to look under the hood.
  let detailsOpen = $state(false);
  let hasDetailsButton = $derived(live || item.status === "error");

  let fileMenu = $derived.by<Action[]>(() => {
    if (item.status !== "complete") return [];
    const path = item.filePath;
    const details: Action = { id: "details", icon: "text", label: $t(detailsOpen ? "downloads.hide_details" : "downloads.details") as string, run: () => (detailsOpen = !detailsOpen) };
    if (!path) return [details];
    const out: Action[] = [];
    if (item.queueKind === "video") {
      out.push({ id: "reencode", icon: "convert", label: $t("reencode.action_label") as string, run: () => onReencode(path) });
      out.push({ id: "edit", icon: "video", label: $t("downloads.vop.action_label") as string, run: () => onEditVideo(path) });
    }
    out.push(details);
    out.push({ id: "delete", icon: "trash", label: $t("downloads.delete_file") as string, run: () => onDeleteFile(item.id), danger: true });
    return out;
  });

  let menuOpen = $state(false);
  let menuEl = $state<HTMLElement | null>(null);
  let menuTrigger = $state<HTMLButtonElement | null>(null);

  async function toggleMenu() {
    menuOpen = !menuOpen;
    if (!menuOpen) return;
    await tick();
    menuItems(menuEl)[0]?.focus();
  }

  function hideMenu(returnFocus: boolean) {
    menuOpen = false;
    if (returnFocus) menuTrigger?.focus();
  }

  function closeMenu(e: Event) {
    if (menuOpen && !menuEl?.contains(e.target as Node)) menuOpen = false;
  }
</script>

<svelte:window onpointerdown={closeMenu} />

<article class="item" class:live data-status={item.status}>
  {#if live}
    <DownloadPoster src={item.thumbnail_url} kind={item.queueKind} durationSeconds={item.durationSeconds} />
  {/if}
  <div class="body">
    <div class="top">
      <h3 title={item.name}>{item.name}</h3>
      {#if live}
        <strong class="percent">{unknown ? "…" : `${Math.round(percent)}%`}</strong>
      {/if}
      <div class="actions">
        {#each actions as action (action.id)}
          <button type="button" class="btn btn-icon" class:danger={action.danger} onclick={action.run} aria-label={action.label} title={action.label}>
            <LineIcon name={action.icon} size={18} />
          </button>
        {/each}
        {#if fileMenu.length > 0}
          <div class="menu" bind:this={menuEl}>
            <button bind:this={menuTrigger} type="button" class="btn btn-icon" aria-haspopup="menu" aria-expanded={menuOpen} onclick={toggleMenu} aria-label={$t("downloads.more_actions") as string} title={$t("downloads.more_actions") as string}>
              <LineIcon name="more" size={18} strokeWidth={3} />
            </button>
            {#if menuOpen}
              <div class="popover" role="menu" tabindex="-1" onkeydown={(e) => onMenuKey(e, menuEl, hideMenu)}>
                {#each fileMenu as action (action.id)}
                  <button type="button" role="menuitem" tabindex="-1" data-action={action.id} class="menu-item" class:destructive={action.danger} onclick={() => { hideMenu(true); action.run(); }}>
                    <LineIcon name={action.icon} size={18} />
                    {action.label}
                  </button>
                {/each}
              </div>
            {/if}
          </div>
        {/if}
      </div>
    </div>

    {#if live}
      <div class="print" class:unknown class:paused={item.status === "paused"} role="progressbar" aria-label={item.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={unknown ? undefined : Math.round(percent)}>
        <span style:width={unknown ? undefined : `${percent}%`}></span>
      </div>
    {/if}

    <p class="facts">
      <span class="what">{facts}</span>
      {#if statusKey}<strong class:waiting>{$t(statusKey)}</strong>{/if}
      {#each numbers as number, i (i)}
        <span class="number" dir="ltr">
          {#if number === speed}<SpeedLine id={item.id} updatedAt={item.lastUpdateAt} />{/if}
          {number}
        </span>
      {/each}
      {#if hasDetailsButton}
        <button type="button" class="disclose" aria-expanded={detailsOpen} onclick={() => (detailsOpen = !detailsOpen)}>
          {$t(detailsOpen ? "downloads.hide_details" : "downloads.details")}
        </button>
      {/if}
    </p>

    {#if item.status === "error" && item.error}
      <RootCauseHint error={item.error} onRetry={() => onRetry(item.id)} />
    {/if}

    {#if detailsOpen && item.status !== "queued"}
      <div class="technical">
        {#if item.status === "downloading"}
          <DownloadPhases
            phase={item.phase}
            plannedFormats={item.plannedFormats}
            stream={item.stream}
            streamsDone={item.streamsDone}
            fragmentIndex={item.fragmentIndex}
            fragmentCount={item.fragmentCount}
            command={item.command}
            downloadMode={item.downloadMode}
          />
        {/if}
        <DownloadLog id={item.id} {live} />
        <DownloadCommand id={item.id} command={item.command} status={item.status} />
      </div>
    {/if}
  </div>
</article>

<style>
  .item {
    display: flex;
    gap: var(--space-4);
    padding-block: var(--space-3);
    border-top: var(--hairline) solid var(--separator);
  }

  .item.live {
    padding-block: var(--space-5);
  }

  .body {
    flex: 1;
    min-width: 0;
  }

  .top {
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }

  h3 {
    flex: 1;
    min-width: 0;
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--font-body);
    font-size: var(--text-md);
    line-height: var(--leading-md);
    font-weight: 600;
    letter-spacing: 0;
  }

  .live h3 {
    font-family: var(--font-display);
    font-size: var(--text-xl);
    line-height: var(--leading-xl);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  .percent {
    font-family: var(--font-display);
    font-size: var(--text-display);
    line-height: 1;
    font-weight: 750;
    letter-spacing: -0.04em;
    font-variant-numeric: tabular-nums;
  }

  .actions {
    display: flex;
    flex-shrink: 0;
    margin-inline-end: -6px;
  }

  .actions .btn {
    border-color: transparent;
    box-shadow: none;
    background: none;
  }

  .actions .btn:hover {
    background: var(--fill-2);
  }

  .actions .danger {
    background: var(--danger);
    color: var(--on-error);
  }

  .menu {
    position: relative;
  }

  .menu .popover {
    position: absolute;
    inset-block-start: calc(100% + 4px);
    inset-inline-end: 0;
    z-index: 40;
    min-width: 220px;
  }

  /* The part still to come is a halftone; what has arrived is solid ink. */
  .print {
    position: relative;
    height: 12px;
    margin-block: var(--space-2) var(--space-3);
    overflow: hidden;
    background:
      radial-gradient(circle, var(--ink-structure) 1.1px, transparent 1.6px) 0 0 / 6px 6px,
      radial-gradient(circle, var(--ink-structure) 1.1px, transparent 1.6px) 3px 3px / 6px 6px;
  }

  .print span {
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    background: var(--progress);
    transition: width var(--duration-slow) var(--ease-out);
  }

  .print.paused span {
    background: var(--text-dim);
  }

  .print.unknown span {
    width: 24%;
    animation: slide 1.2s var(--ease-in-out) infinite alternate;
  }

  @keyframes slide {
    to {
      inset-inline-start: 76%;
    }
  }

  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-4);
    margin: 0;
    font-size: var(--text-base);
    line-height: var(--leading-base);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .what {
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .live .what {
    margin-inline-end: auto;
  }

  .number {
    white-space: nowrap;
  }

  .facts strong {
    color: var(--text);
    font-weight: 650;
  }

  .facts .waiting {
    color: var(--warning);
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

  .technical {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding-block-start: var(--space-3);
  }

  @container downloads (max-width: 560px) {
    .live h3 {
      font-size: var(--text-lg);
      white-space: normal;
    }

    .top {
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-3);
    }

    .live h3 {
      flex-basis: 100%;
    }

    .live .actions {
      margin-inline-start: auto;
    }

    .percent {
      font-size: var(--text-3xl);
    }

    .live .what {
      flex-basis: 100%;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .print.unknown span {
      width: 100%;
      animation: none;
      opacity: 0.5;
    }
  }
</style>
