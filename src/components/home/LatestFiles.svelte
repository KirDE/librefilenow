<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { t, locale } from "$lib/i18n";
  import { pluralKey } from "$lib/home/plural";
  import { relativeTime } from "$lib/relative-time";
  import { platformDisplayName } from "$lib/platform-display-names";
  import { revealFile } from "$lib/downloads/open-file";
  import { sortHistory, type HistoryEntry } from "$lib/downloads/history";
  import { getDownloadStats } from "$lib/stores/download-stats.svelte";
  import { formatBytes } from "$lib/download-format";

  let { refresh = 0 }: { refresh?: number } = $props();

  const SHOWN = 4;
  let files = $state<HistoryEntry[]>([]);
  let stats = $derived(getDownloadStats());

  $effect(() => {
    void refresh;
    invoke<HistoryEntry[] | null>("get_download_history")
      .then((entries) => {
        files = sortHistory((entries ?? []).filter((e) => e.success && e.file_path), "newest").slice(0, SHOWN);
      })
      .catch(() => {});
  });
</script>

{#if files.length > 0 || stats.totalDownloads > 0}
  <section class="latest" aria-labelledby="latest-files">
    <header>
      <h2 id="latest-files">{$t("home.latest")}</h2>
      {#if stats.totalDownloads > 0}
        <a href="/downloads?view=history">
          {$t("home.saved_total", {
            files: $t(pluralKey("home.saved_count", stats.totalDownloads), { count: stats.totalDownloads.toLocaleString($locale) }),
            size: formatBytes(stats.totalBytes),
          })}
        </a>
      {/if}
    </header>
    {#if files.length > 0}
      <ul>
        {#each files as file (file.id)}
          <li>
            <button type="button" onclick={() => revealFile(file.file_path)} title={file.file_path}>
              <span class="title">{file.title}</span>
              <span class="when">{platformDisplayName(file.platform)}, {relativeTime(file.completed_at * 1000, $locale)}</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
{/if}

<style>
  .latest header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0 var(--space-4);
    padding-block-end: var(--space-1);
  }

  h2 {
    margin: 0;
    font-size: var(--text-md);
    line-height: var(--leading-md);
    font-weight: 650;
    letter-spacing: 0;
  }

  a {
    display: inline-flex;
    align-items: center;
    min-height: 28px;
    font-size: var(--text-base);
    color: var(--text-muted);
    text-decoration: none;
  }

  a:hover {
    color: var(--text);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  button {
    display: flex;
    flex-direction: column;
    gap: 2px;
    width: 100%;
    min-height: 44px;
    padding: 0;
    border: none;
    border-radius: 0;
    background: none;
    color: var(--text);
    text-align: start;
    cursor: pointer;
  }

  .title,
  .when {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .title {
    font-size: var(--text-base);
    font-weight: 500;
  }

  .when {
    font-size: var(--text-sm);
    color: var(--text-muted);
  }

  button:hover .title {
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  button:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 4px;
  }

  @container home (max-width: 720px) {
    ul {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-2) var(--space-4);
    }

    li:nth-child(n + 3) {
      display: none;
    }
  }
</style>
