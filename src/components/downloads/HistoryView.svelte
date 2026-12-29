<script lang="ts">
  import { SvelteMap } from "svelte/reactivity";
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { t, locale } from "$lib/i18n";
  import { formatBytes } from "$lib/download-format";
  import { pluralKey } from "$lib/home/plural";
  import { platformDisplayName } from "$lib/platform-display-names";
  import {
    ALL_PLATFORMS,
    DEFAULT_QUERY,
    entryBytes,
    filterHistory,
    groupByDay,
    sortHistory,
    summarizeHistory,
    takeRows,
    type HistoryEntry,
    type HistoryGroup,
    type HistoryQuery,
    type HistorySort,
    type HistoryStatus,
  } from "$lib/downloads/history";

  let {
    entries,
    loading = false,
    onReveal,
    onReencode,
    onAgain,
  }: {
    entries: HistoryEntry[];
    loading?: boolean;
    onReveal: (path: string) => void;
    onReencode: (path: string) => void;
    onAgain: (url: string) => void;
  } = $props();

  const STEP = 60;
  const STATUSES: HistoryStatus[] = ["all", "saved", "failed"];
  const SORTS: HistorySort[] = ["newest", "oldest", "largest", "name"];
  const SITES_SHOWN = 6;

  let query = $state<HistoryQuery>({ ...DEFAULT_QUERY });
  let limit = $state(STEP);
  let allSites = $state(false);

  let summary = $derived(summarizeHistory(entries));
  let sites = $derived.by(() => {
    // Sites where everything failed still need a filter.
    const counts = new SvelteMap<string, number>();
    for (const e of entries) counts.set(e.platform, (counts.get(e.platform) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]);
  });
  let matching = $derived(sortHistory(filterHistory(entries, query), query.sort));
  let groups = $derived(takeRows(groupByDay(matching, query.sort), limit));
  let filtered = $derived(query.text.trim() !== "" || query.platform !== ALL_PLATFORMS || query.status !== "all");

  $effect(() => {
    void [query.text, query.platform, query.status, query.sort];
    limit = STEP;
  });

  function heading(group: HistoryGroup): string {
    if (group.day === "today") return $t("downloads.today") as string;
    if (group.day === "yesterday") return $t("downloads.yesterday") as string;
    const date = new Date(group.at);
    const sameYear = date.getFullYear() === new Date().getFullYear();
    return new Intl.DateTimeFormat($locale, { weekday: "long", day: "numeric", month: "long", year: sameYear ? undefined : "numeric" }).format(date);
  }

  function when(entry: HistoryEntry, group: HistoryGroup): string {
    const date = new Date(entry.completed_at * 1000);
    return group.day === "none"
      ? new Intl.DateTimeFormat($locale, { day: "numeric", month: "short", year: "numeric" }).format(date)
      : new Intl.DateTimeFormat($locale, { hour: "2-digit", minute: "2-digit" }).format(date);
  }

  /** Draws the next rows a screen before they are needed. */
  function whenNear(node: HTMLElement) {
    const observer = new IntersectionObserver((seen) => {
      if (seen.some((s) => s.isIntersecting)) limit += STEP;
    }, { rootMargin: "600px" });
    observer.observe(node);
    return { destroy: () => observer.disconnect() };
  }
</script>

{#if loading && entries.length === 0}
  <p class="quiet" role="status">{$t("downloads.history_loading")}</p>
{:else if entries.length === 0}
  <p class="quiet">{$t("downloads.history_empty")}</p>
{:else}
  <header>
    <h1>
      {$t("home.saved_total", {
        files: $t(pluralKey("home.saved_count", summary.files), { count: summary.files.toLocaleString($locale) }),
        size: formatBytes(summary.bytes),
      })}
    </h1>
    <div class="sites" role="group" aria-label={$t("downloads.history_sites") as string}>
      <button type="button" aria-pressed={query.platform === ALL_PLATFORMS} onclick={() => (query.platform = ALL_PLATFORMS)}>
        {$t("downloads.history_all_sites")}
      </button>
      {#each allSites ? sites : sites.slice(0, SITES_SHOWN) as [platform, count] (platform)}
        <button type="button" aria-pressed={query.platform === platform} onclick={() => (query.platform = platform)}>
          {platformDisplayName(platform)} <small>{count}</small>
        </button>
      {/each}
      {#if !allSites && sites.length > SITES_SHOWN}
        <button type="button" class="link" onclick={() => (allSites = true)}>
          {$t("downloads.show_more", { count: sites.length - SITES_SHOWN })}
        </button>
      {/if}
    </div>
    <div class="tools">
      <label class="search">
        <LineIcon name="search" size={18} />
        <input type="search" class="input" bind:value={query.text} placeholder={$t("downloads.history_search") as string} aria-label={$t("downloads.history_search") as string} />
      </label>
      <div class="segmented" role="group" aria-label={$t("downloads.filter_label") as string}>
        {#each STATUSES as status (status)}
          <button type="button" class="segmented-btn" class:active={query.status === status} aria-pressed={query.status === status} onclick={() => (query.status = status)}>
            {$t(`downloads.history_status_${status}`)}
          </button>
        {/each}
      </div>
      <select class="input" bind:value={query.sort} aria-label={$t("downloads.history_sort") as string}>
        {#each SORTS as sort (sort)}
          <option value={sort}>{$t(`downloads.history_sort_${sort}`)}</option>
        {/each}
      </select>
    </div>
  </header>

  {#if matching.length === 0}
    <div class="none" role="status">
      <p>{$t("downloads.history_no_match")}</p>
      <button type="button" class="btn" onclick={() => (query = { ...DEFAULT_QUERY })}>{$t("downloads.history_reset")}</button>
    </div>
  {:else}
    {#if filtered}
      <p class="found" role="status">{$t(pluralKey("home.saved_count", matching.length), { count: matching.length })}</p>
    {/if}
    {#each groups as group (group.key)}
      <section>
        {#if group.day !== "none"}<h2>{heading(group)}</h2>{/if}
        <ul>
          {#each group.entries as entry (entry.id)}
            <li>
              <div class="words">
                <span class="title" title={entry.file_path ?? entry.url}>{entry.title || entry.url}</span>
                <span class="meta">
                  {platformDisplayName(entry.platform)}{#if entryBytes(entry) > 0}, {formatBytes(entryBytes(entry))}{/if}
                </span>
                {#if !entry.success}
                  <span class="failure">{entry.error || $t("downloads.status.error")}</span>
                {/if}
              </div>
              <time datetime={new Date(entry.completed_at * 1000).toISOString()}>{when(entry, group)}</time>
              <div class="actions">
                {#if entry.success && entry.file_path && entry.kind === "video"}
                  <button type="button" class="btn btn-icon" onclick={() => onReencode(entry.file_path!)} aria-label={$t("reencode.action_label")} title={$t("reencode.action_label")}>
                    <LineIcon name="convert" size={18} />
                  </button>
                {/if}
                {#if entry.success && entry.file_path}
                  <button type="button" class="btn btn-icon" onclick={() => onReveal(entry.file_path!)} aria-label={$t("downloads.open_folder")} title={$t("downloads.open_folder")}>
                    <LineIcon name="folder" size={18} />
                  </button>
                {/if}
                <button type="button" class="btn btn-icon" onclick={() => onAgain(entry.url)} aria-label={$t("downloads.history_redownload")} title={$t("downloads.history_redownload")}>
                  <LineIcon name="retry" size={18} />
                </button>
              </div>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
    {#if limit < matching.length}
      {#key limit}<div use:whenNear aria-hidden="true"></div>{/key}
    {/if}
  {/if}
{/if}

<style>
  h1 {
    max-width: 18ch;
    margin: 0;
    font-size: var(--text-poster-sm);
    line-height: 0.96;
    font-weight: 750;
    letter-spacing: -0.04em;
    text-wrap: balance;
  }

  .sites {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-4);
    margin-block: var(--space-4) var(--space-3);
  }

  .sites button {
    min-height: 34px;
    padding: 0;
    border: none;
    border-block: 2px solid transparent;
    border-radius: 0;
    background: none;
    color: var(--text-muted);
    font-size: var(--text-md);
    font-weight: 500;
    cursor: pointer;
  }

  .sites button:hover {
    color: var(--text);
  }

  .sites button[aria-pressed="true"] {
    border-block-end-color: var(--cta);
    color: var(--text);
    font-weight: 650;
  }

  .sites button:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 3px;
  }

  .sites small {
    font-size: var(--text-sm);
    font-weight: 500;
    color: var(--text-dim);
    font-variant-numeric: tabular-nums;
  }

  .sites .link {
    color: var(--accent-hi);
  }

  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    padding-block-end: var(--space-3);
    border-bottom: 3px solid var(--text);
  }

  .search {
    position: relative;
    flex: 1 1 220px;
    color: var(--text-dim);
  }

  .search :global(svg) {
    position: absolute;
    inset-inline-start: 10px;
    inset-block-start: 9px;
    pointer-events: none;
  }

  .search .input {
    width: 100%;
    height: 36px;
    padding-inline-start: 36px;
  }

  select.input {
    width: auto;
    height: 36px;
  }

  .found {
    margin: var(--space-3) 0 0;
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .quiet,
  .none p {
    margin: 0;
    max-width: 24ch;
    font-family: var(--font-display);
    font-size: var(--text-3xl);
    line-height: var(--leading-3xl);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  .none {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-4);
    padding-block: var(--space-6);
  }

  section {
    content-visibility: auto;
    contain-intrinsic-size: auto 480px;
  }

  h2 {
    margin: 0;
    padding-block: var(--space-5) var(--space-2);
    font-size: var(--text-lg);
    line-height: var(--leading-lg);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  h2::first-letter {
    text-transform: uppercase;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto 112px;
    align-items: center;
    gap: var(--space-4);
    min-height: 52px;
    padding-block: var(--space-1);
    border-top: var(--hairline) solid var(--separator);
  }

  .words {
    display: grid;
    min-width: 0;
  }

  .title,
  .failure {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .title {
    font-size: var(--text-md);
    line-height: var(--leading-md);
    font-weight: 550;
  }

  .meta,
  .failure,
  time {
    font-size: var(--text-base);
    line-height: var(--leading-base);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .failure {
    color: var(--danger);
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    margin-inline-end: -6px;
  }

  .actions .btn {
    border-color: transparent;
    box-shadow: none;
    background: none;
    color: var(--text-muted);
  }

  .actions .btn:hover {
    background: var(--fill-2);
    color: var(--text);
  }

  @container downloads (max-width: 560px) {
    h1 {
      font-size: var(--text-display);
    }

    li {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: var(--space-2);
    }

    time {
      display: none;
    }
  }
</style>
