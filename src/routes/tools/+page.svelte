<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { t } from "$lib/i18n";
  import ToolLink from "$components/tools/ToolLink.svelte";
  import ToolsSearchBar from "$components/tools/ToolsSearchBar.svelte";
  import { buildIndex, search, toolHref, type IndexedTool, type PlatformFilter } from "$lib/tools/catalog";
  import { indexKeys } from "$lib/tools/index-keys";
  import { shelfRecents } from "$lib/tools/shelf";
  import { getShelf, rememberTool } from "$lib/tools/shelf-store.svelte";

  // `/tools?q=instagram` opens the hub already filtered, for the palette and for links.
  let query = $state(page.url.searchParams.get("q") ?? "");
  let filter = $state<PlatformFilter>("all");
  let pointed = $state<string | null>(null);

  let index = $derived(buildIndex((k) => $t(k) as string));
  let searching = $derived(query.trim() !== "");
  let groups = $derived(search(index, query, filter));
  let count = $derived(groups.reduce((n, g) => n + g.tools.length, 0));

  const pick = (ids: string[]) => ids.map((id) => index.find((e) => e.tool.id === id)).filter((e): e is IndexedTool => !!e);
  let pinned = $derived(pick(getShelf().pinned));
  let recent = $derived(pick(shelfRecents(getShelf())));

  let hint = $derived(pointed ?? countLabel(count));

  function countLabel(n: number): string {
    return n === 1 ? ($t("tools.hub.tool_count_one") as string) : ($t("tools.hub.tool_count", { count: n }) as string);
  }

  function openFirst() {
    const first = groups[0]?.tools[0]?.tool;
    if (!first) return;
    rememberTool(first.id);
    void goto(toolHref(first));
  }
</script>

<div class="hub" use:indexKeys>
  <h1 class="sr-only">{$t("tools.hub.title")}</h1>
  <ToolsSearchBar bind:query bind:filter autofocus {hint} onsubmit={openFirst} />

  {#if !searching && (pinned.length > 0 || recent.length > 0)}
    <div class="shelf">
      {#if pinned.length > 0}
        <section>
          <h2>{$t("tools.hub.pinned")}</h2>
          <ul>
            {#each pinned as entry (entry.tool.id)}<ToolLink {entry} showSite onhint={(text) => (pointed = text)} />{/each}
          </ul>
        </section>
      {/if}
      {#if recent.length > 0}
        <section>
          <h2>{$t("tools.hub.recent")}</h2>
          <ul>
            {#each recent as entry (entry.tool.id)}<ToolLink {entry} showSite onhint={(text) => (pointed = text)} />{/each}
          </ul>
        </section>
      {/if}
    </div>
  {/if}

  {#if groups.length === 0}
    <div class="none">
      <p>{$t("tools.hub.empty_title")}</p>
      <span>{$t("tools.hub.empty_desc")}</span>
    </div>
  {:else}
    <div class="index">
      {#each groups as group (group.category.id)}
        <section>
          <h2>
            <a href="/tools/{group.category.id}">{$t(`tools.categories.${group.category.id}.name`)}</a>
            <small>{group.tools.length}</small>
          </h2>
          <ul>
            {#each group.tools as entry (entry.tool.id)}
              <ToolLink {entry} onhint={(text) => (pointed = text)} />
            {/each}
          </ul>
        </section>
      {/each}
    </div>
  {/if}
</div>

<style>
  .hub {
    width: 100%;
    padding: var(--space-3) clamp(var(--space-4), 5cqw, 56px) var(--space-9);
    container: tools / inline-size;
  }

  /* An index at the back of a book: it fills columns, headings stay with their first lines. */
  .index {
    columns: 3 220px;
    column-gap: var(--space-7);
    margin-block-start: var(--space-4);
  }

  section {
    padding-block-end: var(--space-6);
  }

  h2 {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    margin: 0;
    padding-block-end: var(--space-1);
    break-after: avoid;
    font-size: var(--text-xl);
    line-height: var(--leading-xl);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  h2 a {
    color: var(--accent-hi);
    text-decoration: none;
  }

  h2 a:hover {
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
  }

  h2 a:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 2px;
  }

  h2 small {
    font-family: var(--font-body);
    font-size: var(--text-base);
    font-weight: 400;
    letter-spacing: 0;
    color: var(--text-dim);
    font-variant-numeric: tabular-nums;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .shelf {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-7);
    margin-block: var(--space-4) var(--space-5);
    border-bottom: var(--hairline) solid var(--separator);
  }

  .shelf section {
    flex: 1 1 280px;
    padding-block-end: var(--space-4);
  }

  .shelf ul {
    columns: 2 140px;
    column-gap: var(--space-5);
  }

  .none {
    padding-block: var(--space-7);
  }

  .none p {
    margin: 0 0 var(--space-2);
    font-family: var(--font-display);
    font-size: var(--text-3xl);
    line-height: var(--leading-3xl);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  .none span {
    color: var(--text-muted);
  }

  .sr-only {
    position: absolute;
    clip-path: inset(50%);
    white-space: nowrap;
    pointer-events: none;
  }
</style>
