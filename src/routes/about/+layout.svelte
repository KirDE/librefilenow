<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { t } from "$lib/i18n";
  import { setToolbar } from "$lib/stores/toolbar-store.svelte";
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();

  const TABS = [
    { id: "/about", labelKey: "about.tab.overview" },
    { id: "/about/changelog", labelKey: "about.tab.changelog" },
    { id: "/about/project", labelKey: "about.tab.project" },
    { id: "/about/terms", labelKey: "about.tab.terms" },
  ];

  $effect(() =>
    setToolbar({
      segments: TABS.map((tab) => ({ id: tab.id, label: $t(tab.labelKey) as string })),
      activeSegment: page.url.pathname.replace(/\/$/, ""),
      onSegment: (id) => void goto(id),
    }),
  );
</script>

<div class="about">
  {@render children()}
</div>

<style>
  .about {
    flex: 1;
    display: flex;
    flex-direction: column;
    width: 100%;
    min-height: 100%;
    padding: var(--space-5) clamp(var(--space-4), 5cqw, 56px) var(--space-7);
    container: about / inline-size;
  }

  .about :global(h1) {
    margin: 0;
    font-size: var(--text-poster-sm);
    line-height: 0.98;
    font-weight: 750;
    letter-spacing: -0.04em;
    text-wrap: balance;
  }

  @container about (max-width: 560px) {
    .about :global(h1) {
      font-size: var(--text-display);
    }
  }
</style>
