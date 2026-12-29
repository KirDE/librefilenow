<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { t } from "$lib/i18n";
  import ToolLink from "$components/tools/ToolLink.svelte";
  import ToolsSearchBar from "$components/tools/ToolsSearchBar.svelte";
  import { buildIndex, categoryById, search, toolHref, toolsOf, type PlatformFilter } from "$lib/tools/catalog";
  import { indexKeys } from "$lib/tools/index-keys";
  import { rememberTool } from "$lib/tools/shelf-store.svelte";

  let category = $derived(categoryById(page.params.category ?? ""));

  let query = $state("");
  let filter = $state<PlatformFilter>("all");
  let index = $derived(buildIndex((k) => $t(k) as string));
  let tools = $derived(category ? (search(index, query, filter, category.id)[0]?.tools ?? []) : []);
  // Searching two tools is silly; the field appears once there is something to search.
  let searchable = $derived(category !== undefined && toolsOf(category.id).length > 6);
  let hint = $derived(
    tools.length === 1 ? ($t("tools.hub.tool_count_one") as string) : ($t("tools.hub.tool_count", { count: tools.length }) as string),
  );

  function openFirst() {
    const first = tools[0]?.tool;
    if (!first) return;
    rememberTool(first.id);
    void goto(toolHref(first));
  }
</script>

<div class="category" use:indexKeys>
  <a class="back" href="/tools">{$t("tools.hub.all_tools")}</a>

  {#if !category}
    <h1>{$t("tools.hub.empty_title")}</h1>
  {:else}
    <h1>{$t(`tools.categories.${category.id}.name`)}</h1>
    <p class="lead">{$t(`tools.categories.${category.id}.desc`)}</p>
    {#if searchable}
      <ToolsSearchBar bind:query bind:filter {hint} onsubmit={openFirst} />
    {/if}
    {#if tools.length === 0}
      <p class="lead">{$t("tools.hub.empty_desc")}</p>
    {:else}
      <ul class:ruled={!searchable}>
        {#each tools as entry (entry.tool.id)}
          <ToolLink {entry} detailed />
        {/each}
      </ul>
    {/if}
  {/if}
</div>

<style>
  .category {
    width: 100%;
    padding: var(--space-4) clamp(var(--space-4), 5cqw, 56px) var(--space-9);
    container: tools / inline-size;
  }

  .back {
    font-size: var(--text-base);
    font-weight: 500;
    color: var(--accent-hi);
    text-underline-offset: 3px;
  }

  h1 {
    margin: var(--space-3) 0 var(--space-2);
    font-size: var(--text-poster-md);
    line-height: var(--leading-poster);
    font-weight: 750;
    letter-spacing: -0.045em;
    text-wrap: balance;
  }

  .lead {
    max-width: 60ch;
    margin: 0 0 var(--space-4);
    font-size: var(--text-md);
    line-height: 1.5;
    color: var(--text-muted);
  }

  .category :global([data-tools-search]) {
    height: 56px;
    font-size: var(--text-3xl);
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
    gap: 0 var(--space-7);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .ruled {
    margin-block-start: var(--space-5);
    border-top: 3px solid var(--text);
  }

  @container tools (max-width: 640px) {
    h1 {
      font-size: var(--text-poster-sm);
      overflow-wrap: anywhere;
    }
  }
</style>
