<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/state";
  import { invoke } from "@tauri-apps/api/core";
  import { pluginInvoke } from "$lib/plugin-invoke";
  import { t, locale } from "$lib/i18n";
  import { setToolbar, type ToolbarAction } from "$lib/stores/toolbar-store.svelte";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import {
    getDownloads,
    formatBytes,
    getCounts,
    getFinishedCount,
    removeDownload,
    markGenericComplete,
    type CourseDownloadItem,
    type GenericDownloadItem,
  } from "$lib/stores/download-store.svelte";
  import { getDownloadStats } from "$lib/stores/download-stats.svelte";
  import { pluralKey } from "$lib/home/plural";
  import type { HistoryEntry } from "$lib/downloads/history";
  import CourseItem from "$components/downloads/CourseItem.svelte";
  import QueueItem from "$components/downloads/QueueItem.svelte";
  import HistoryView from "$components/downloads/HistoryView.svelte";
  import FailedLeftoversDialog, { type LeftoverFile } from "$components/downloads/FailedLeftoversDialog.svelte";
  import ReencodeDialog from "$components/dialog/ReencodeDialog.svelte";
  import ToolsPanel from "$components/downloads/ToolsPanel.svelte";
  import VideoOpsOverlay from "$components/downloads/VideoOpsOverlay.svelte";
  import { getSettings, updateSettings } from "$lib/stores/settings-store.svelte";
  import { stopDownload as stopNamiDownload } from "$lib/stores/nami_download_store.svelte";



  let downloads = $derived(getDownloads());
  let courseList = $derived(
    [...downloads.values()].filter((d): d is CourseDownloadItem => d.kind === "course")
  );
  let genericList = $derived(
    [...downloads.values()].filter((d): d is GenericDownloadItem => d.kind === "generic")
  );

  let grouped = $derived.by(() => {
    const active: GenericDownloadItem[] = [];
    const paused: GenericDownloadItem[] = [];
    const queued: GenericDownloadItem[] = [];
    const finished: GenericDownloadItem[] = [];
    const errored: GenericDownloadItem[] = [];
    const completed: GenericDownloadItem[] = [];
    for (const d of genericList) {
      if (d.status === "downloading" || d.status === "seeding") active.push(d);
      else if (d.status === "paused") paused.push(d);
      else if (d.status === "queued") queued.push(d);
      else {
        finished.push(d);
        if (d.status === "error") errored.push(d);
        else if (d.status === "complete") completed.push(d);
      }
    }

    const byRecency = (a: GenericDownloadItem, b: GenericDownloadItem) =>
      (b.lastUpdateAt || b.startedAt || b.id) - (a.lastUpdateAt || a.startedAt || a.id);

    finished.sort(byRecency);
    completed.sort(byRecency);
    errored.sort(byRecency);

    return { active, paused, queued, finished, errored, completed };
  });

  type StatusFilter = "all" | "active" | "queued" | "completed" | "failed";
  const FILTERS: { value: StatusFilter; key: string }[] = [
    { value: "all", key: "downloads.filter.all" },
    { value: "active", key: "downloads.filter.active" },
    { value: "queued", key: "downloads.filter.queued" },
    { value: "completed", key: "downloads.filter.completed" },
    { value: "failed", key: "downloads.filter.failed" },
  ];
  let statusFilter = $state<StatusFilter>("all");

  let filterCounts = $derived({
    all: genericList.length,
    active: grouped.active.length + grouped.paused.length,
    queued: grouped.queued.length,
    completed: grouped.completed.length,
    failed: grouped.errored.length,
  });

  let showSection = $derived({
    active: statusFilter === "all" || statusFilter === "active",
    queued: statusFilter === "all" || statusFilter === "queued",
    completed: statusFilter === "all" || statusFilter === "completed",
    failed: statusFilter === "all" || statusFilter === "failed",
  });

  let finishedFiltered = $derived.by(() => {
    if (statusFilter === "completed") return grouped.completed;
    if (statusFilter === "failed") return grouped.errored;
    return grouped.finished;
  });

  const FINISHED_PAGE_SIZE = 20;
  let finishedVisibleCount = $state(FINISHED_PAGE_SIZE);

  let visibleFinished = $derived(
    finishedFiltered.length <= finishedVisibleCount
      ? finishedFiltered
      : finishedFiltered.slice(0, finishedVisibleCount)
  );

  let hasDownloads = $derived(courseList.length > 0 || genericList.length > 0);
  let finishedCount = $derived(getFinishedCount());
  let dlStats = $derived(getDownloadStats());

  async function cancelDownload(courseId: number) {
    try {
      await pluginInvoke("courses", "cancel_course_download", { courseId });
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    }
  }

  async function cancelGenericDownload(id: number) {
    markGenericComplete(id, false, "Download cancelled");
    try {
      await invoke("cancel_generic_download", { downloadId: id });
    } catch {
      // Marked locally
    }
    try {
      await stopNamiDownload(String(id));
    } catch {
      // Ignore if not a nami task
    }
  }

  async function pauseDownload(id: number) {
    try {
      await invoke("pause_download", { downloadId: id });
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    }
  }

  async function resumeDownload(id: number) {
    try {
      await invoke("resume_download", { downloadId: id });
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    }
  }

  async function retryDownload(id: number) {
    try {
      await invoke("retry_download", { downloadId: id });
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    }
  }

  let pendingRemove = $state<number | null>(null);
  let pendingRemoveTimer = $state<ReturnType<typeof setTimeout> | null>(null);
  let leftoversOpen = $state(false);
  let leftoverFiles = $state<LeftoverFile[]>([]);
  let leftoversId = $state<number | null>(null);

  async function removeOfferingLeftovers(id: number) {
    let files: LeftoverFile[] = [];
    try {
      files = await invoke<LeftoverFile[]>("failed_download_leftovers", { downloadId: id });
    } catch {
      files = [];
    }
    if (files.length > 0) {
      leftoverFiles = files;
      leftoversId = id;
      leftoversOpen = true;
      return;
    }
    await finishRemove(id, false);
  }

  async function finishRemove(id: number, deletePartials: boolean) {
    try {
      await invoke("remove_download", { downloadId: id, deletePartials });
    } catch {
      // Generic / client-side item not tracked in backend download_queue
    } finally {
      removeDownload(id);
    }
  }

  function removeItem(id: number) {
    if (pendingRemove === id) {
      if (pendingRemoveTimer) clearTimeout(pendingRemoveTimer);
      pendingRemove = null;
      pendingRemoveTimer = null;
      void removeOfferingLeftovers(id);
    } else {
      if (pendingRemoveTimer) clearTimeout(pendingRemoveTimer);
      pendingRemove = id;
      pendingRemoveTimer = setTimeout(() => {
        pendingRemove = null;
        pendingRemoveTimer = null;
      }, 3000);
    }
  }

  async function removeItemWithFile(id: number) {
    if (!confirm($t("downloads.delete_file_confirm"))) return;
    try {
      await invoke("remove_download", { downloadId: id, deleteFile: true });
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    }
  }

  async function clearFinished() {
    if (!confirm($t("downloads.clear_confirm"))) return;
    try {
      await invoke("clear_finished_downloads");
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    }
    for (const [id, item] of getDownloads()) {
      if (item.status === "complete" || item.status === "error") {
        removeDownload(id);
      }
    }
  }

  async function pauseAll() {
    try {
      await invoke("pause_all_downloads");
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    }
  }

  async function resumeAll() {
    try {
      await invoke("resume_all_downloads");
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    }
  }

  async function revealFile(path: string) {
    try {
      await invoke("reveal_file", { path });
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    }
  }

  let reencodePath = $state<string | null>(null);

  function openReencode(path: string) {
    reencodePath = path;
  }

  let vopPath = $state<string | null>(null);

  type View = "active" | "history" | "tools";
  const asked = page.url.searchParams.get("view");
  let viewMode = $state<View>(asked === "history" || asked === "tools" ? asked : "active");

  // The toolbar acts on the list beneath it: view switcher in the centre,
  // bulk actions trailing. Registered here so the shell renders them.
  $effect(() => {
    const actions: ToolbarAction[] = [];
    if (viewMode === "active") {
      if (grouped.active.length > 0) {
        actions.push({ id: "pause-all", label: $t("downloads.pause_all") as string, icon: "M8 5v14M16 5v14", onClick: pauseAll });
      }
      if (grouped.paused.length > 0) {
        actions.push({ id: "resume-all", label: $t("downloads.resume_all") as string, icon: "M7 4l13 8-13 8z", onClick: resumeAll });
      }
      if (finishedCount > 0) {
        actions.push({ id: "clear-finished", label: $t("downloads.clear_finished") as string, icon: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3", onClick: clearFinished });
      }
    } else if (viewMode === "history" && historyEntries.length > 0) {
      actions.push({ id: "clear-history", label: $t("downloads.history_clear") as string, icon: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3", onClick: clearHistory });
    }
    return setToolbar({
      segments: [
        { id: "active", label: $t("downloads.view_queue") as string, count: getCounts().badge },
        { id: "history", label: $t("downloads.view_history") as string },
        { id: "tools", label: $t("downloads.view_tools") as string },
      ],
      activeSegment: viewMode,
      onSegment: (id) => {
        if (id === "history") { if (viewMode !== "history") toggleHistoryView(); }
        else if (id === "tools") { if (viewMode !== "tools") toggleToolsView(); }
        else viewMode = "active";
      },
      actions,
    });
  });
  let historyEntries = $state<HistoryEntry[]>([]);
  let historyLoading = $state(false);

  async function loadHistory() {
    historyLoading = true;
    try {
      historyEntries = await invoke<HistoryEntry[]>("get_download_history");
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    } finally {
      historyLoading = false;
    }
  }

  async function clearHistory() {
    if (!confirm($t("downloads.history_clear_confirm") as string)) return;
    try {
      await invoke("clear_download_history");
      historyEntries = [];
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    }
  }

  function toggleHistoryView() {
    if (viewMode === "history") {
      viewMode = "active";
    } else {
      viewMode = "history";
      loadHistory();
    }
  }

  function toggleToolsView() {
    viewMode = viewMode === "tools" ? "active" : "tools";
  }

  async function historyRetry(url: string) {
    try {
      const settings = (await import("$lib/stores/settings-store.svelte")).getSettings();
      const outputDir = settings?.download.default_output_dir ?? "";
      if (!outputDir) {
        showToast("error", $t("common.error") as string);
        return;
      }
      await invoke("download_from_url", {
        url,
        outputDir,
        downloadMode: null,
        quality: settings?.download.video_quality ?? "best",
        formatId: null,
        referer: null,
      });
      viewMode = "active";
      showToast("info", $t("downloads.history_requeued") as string);
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    }
  }

  let dragId = $state<number | null>(null);
  let dropTargetId = $state<number | null>(null);
  let dropPosition = $state<"before" | "after">("before");

  function onDragStart(e: DragEvent, id: number) {
    dragId = id;
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(id));
    }
  }

  function onDragOver(e: DragEvent, id: number) {
    if (dragId === null || dragId === id) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const midpoint = rect.top + rect.height / 2;
    dropPosition = e.clientY < midpoint ? "before" : "after";
    dropTargetId = id;
  }

  function onDragLeave(e: DragEvent, id: number) {
    if (dropTargetId === id) {
      dropTargetId = null;
    }
  }

  async function onDrop(e: DragEvent, targetId: number) {
    e.preventDefault();
    const movingId = dragId;
    const position = dropPosition;
    dragId = null;
    dropTargetId = null;
    if (movingId === null || movingId === targetId) return;

    const order = grouped.queued.map((q) => q.id);
    const fromIdx = order.indexOf(movingId);
    if (fromIdx === -1) return;
    order.splice(fromIdx, 1);
    let targetIdx = order.indexOf(targetId);
    if (targetIdx === -1) return;
    if (position === "after") targetIdx += 1;
    order.splice(targetIdx, 0, movingId);

    try {
      await invoke<boolean>("reorder_queue", { ids: order });
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    }
  }

  function onDragEnd() {
    dragId = null;
    dropTargetId = null;
  }

  function onKeydown(e: KeyboardEvent) {
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName?.toLowerCase();
    const isEditable =
      tag === "input" ||
      tag === "textarea" ||
      tag === "select" ||
      target?.isContentEditable;
    if (isEditable) return;
    if (e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && (e.key === "h" || e.key === "H")) {
      e.preventDefault();
      toggleHistoryView();
    }
  }

  let clock = $state(Date.now());

  onMount(() => {
    if (viewMode === "history") void loadHistory();
    window.addEventListener("keydown", onKeydown);
    const tick = setInterval(() => { clock = Date.now(); }, 1000);
    return () => {
      window.removeEventListener("keydown", onKeydown);
      clearInterval(tick);
    };
  });

</script>

<div class="downloads">
  {#if viewMode === "history"}
    <HistoryView entries={historyEntries} loading={historyLoading} onReveal={revealFile} onReencode={openReencode} onAgain={historyRetry} />
  {:else if viewMode === "tools"}
    <ToolsPanel />
  {:else if hasDownloads}
    <h1 class="sr-only">{$t("downloads.title")}</h1>
    <div class="bar">
      <div class="segmented" role="group" aria-label={$t("downloads.filter_label")}>
        {#each FILTERS as filter (filter.value)}
          <button
            type="button"
            class="segmented-btn"
            class:active={statusFilter === filter.value}
            aria-pressed={statusFilter === filter.value}
            onclick={() => { statusFilter = filter.value; finishedVisibleCount = FINISHED_PAGE_SIZE; }}
          >
            {$t(filter.key)}
            <span class="count">{filterCounts[filter.value]}</span>
          </button>
        {/each}
      </div>
      <label class="limit">
        <span>{$t("settings.download.speed_limit")}</span>
        <select
          class="input"
          value={getSettings()?.download.speed_limit || "unlimited"}
          onchange={(e) => {
            const val = e.currentTarget.value;
            updateSettings({ download: { speed_limit: val === "unlimited" ? "" : val } });
          }}
        >
          <option value="unlimited">{$t("downloads.speed_unlimited")}</option>
          <option value="500K">500 KB/s</option>
          <option value="1M">1 MB/s</option>
          <option value="2M">2 MB/s</option>
          <option value="5M">5 MB/s</option>
          <option value="10M">10 MB/s</option>
        </select>
      </label>
    </div>

    {#if showSection.active}
      {#each grouped.active as item (item.id)}{@render queueItem(item)}{/each}
      {#each grouped.paused as item (item.id)}{@render queueItem(item)}{/each}
      {#each courseList as item (item.id)}<CourseItem {item} onCancel={cancelDownload} />{/each}
    {/if}

    {#if showSection.queued && grouped.queued.length > 0}
      <h2>
        {$t("downloads.section_queued")}
        {#if grouped.queued.length > 1}<small>{$t("downloads.reorder_hint")}</small>{/if}
      </h2>
      {#each grouped.queued as item (item.id)}
        <div
          class="queue-drop-zone"
          class:drop-before={dropTargetId === item.id && dropPosition === "before"}
          class:drop-after={dropTargetId === item.id && dropPosition === "after"}
          class:dragging={dragId === item.id}
          draggable="true"
          role="listitem"
          ondragstart={(e) => onDragStart(e, item.id)}
          ondragover={(e) => onDragOver(e, item.id)}
          ondragleave={(e) => onDragLeave(e, item.id)}
          ondrop={(e) => onDrop(e, item.id)}
          ondragend={onDragEnd}
        >
          {@render queueItem(item)}
        </div>
      {/each}
    {/if}

    {#if (showSection.completed || showSection.failed) && finishedFiltered.length > 0}
      <h2>{$t("downloads.section_finished")}</h2>
      {#each visibleFinished as item (item.id)}{@render queueItem(item)}{/each}
      {#if finishedFiltered.length > finishedVisibleCount}
        <button type="button" class="btn btn-lg show-more" onclick={() => { finishedVisibleCount += FINISHED_PAGE_SIZE; }}>
          {$t("downloads.show_more", { count: finishedFiltered.length - finishedVisibleCount })}
        </button>
      {/if}
    {/if}
  {:else}
    <div class="empty">
      <h1>{$t("downloads.empty")}</h1>
      <p>{$t("downloads.empty_hint")}</p>
      <div class="empty-actions">
        <a href="/" class="btn btn-primary btn-xl">{$t("downloads.empty_cta")}</a>
        <button type="button" class="btn btn-xl" onclick={toggleHistoryView}>{$t("downloads.history_view_link")}</button>
      </div>
      {#if dlStats.totalDownloads > 0}
        <p>
          {$t("home.saved_total", {
            files: $t(pluralKey("home.saved_count", dlStats.totalDownloads), { count: dlStats.totalDownloads.toLocaleString($locale) }),
            size: formatBytes(dlStats.totalBytes),
          })}
        </p>
      {/if}
    </div>
  {/if}
</div>

<ReencodeDialog bind:inputPath={reencodePath} />

<FailedLeftoversDialog
  bind:open={leftoversOpen}
  files={leftoverFiles}
  onRemove={(deletePartials) => {
    if (leftoversId !== null) void finishRemove(leftoversId, deletePartials);
  }}
/>

{#if vopPath}
  <VideoOpsOverlay filePath={vopPath} onClose={() => (vopPath = null)} />
{/if}

{#snippet queueItem(item: GenericDownloadItem)}
  <QueueItem
    {item}
    {clock}
    confirming={pendingRemove === item.id}
    onPause={pauseDownload}
    onResume={resumeDownload}
    onCancel={cancelGenericDownload}
    onRetry={retryDownload}
    onRemove={removeItem}
    onReveal={revealFile}
    onReencode={openReencode}
    onEditVideo={(path) => (vopPath = path)}
    onDeleteFile={removeItemWithFile}
  />
{/snippet}

<style>
  .downloads {
    flex: 1;
    width: 100%;
    min-height: 100%;
    padding: var(--space-5) clamp(var(--space-4), 5cqw, 56px) var(--space-8);
    container: downloads / inline-size;
    display: flex;
    flex-direction: column;
  }

  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-4);
    padding-block-end: var(--space-3);
    border-bottom: 3px solid var(--text);
  }

  .bar .segmented {
    flex-wrap: wrap;
    margin-inline-start: calc(-1 * var(--space-3));
  }

  .count {
    font-weight: 500;
    color: var(--text-dim);
    font-variant-numeric: tabular-nums;
  }

  .limit {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .limit .input {
    width: auto;
  }

  h2 {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
    margin: 0;
    padding-block: var(--space-6) var(--space-2);
    font-size: var(--text-xl);
    line-height: var(--leading-xl);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  h2 small {
    font-family: var(--font-body);
    font-size: var(--text-base);
    font-weight: 400;
    letter-spacing: 0;
    color: var(--text-muted);
  }

  /* Reordering the queue: a coral line where the row will land. */
  .queue-drop-zone {
    position: relative;
    cursor: grab;
  }

  .queue-drop-zone.dragging {
    opacity: 0.45;
  }

  .drop-before::before,
  .drop-after::after {
    content: "";
    position: absolute;
    inset-inline: 0;
    height: 3px;
    background: var(--cta);
  }

  .drop-before::before {
    inset-block-start: -1px;
  }

  .drop-after::after {
    inset-block-end: -2px;
  }

  .show-more {
    align-self: flex-start;
    margin-block-start: var(--space-4);
  }

  .empty {
    margin-block: auto 0;
    padding-block-end: var(--space-5);
  }

  .empty h1 {
    max-width: 12ch;
    margin: 0;
    font-size: var(--text-poster-md);
    line-height: var(--leading-poster);
    font-weight: 750;
    letter-spacing: -0.045em;
    text-wrap: balance;
  }

  .empty p {
    max-width: 52ch;
    margin: var(--space-4) 0;
    font-size: var(--text-md);
    line-height: 1.5;
    color: var(--text-muted);
  }

  .empty-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .sr-only {
    position: absolute;
    clip-path: inset(50%);
    white-space: nowrap;
    pointer-events: none;
  }

  @container downloads (max-width: 560px) {
    .empty h1 {
      font-size: var(--text-poster-sm);
    }
  }
</style>
