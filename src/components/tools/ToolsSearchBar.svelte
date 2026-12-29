<script lang="ts">
  /**
   * Search and platform filter of the hub and the category pages. The filter
   * is remembered between visits. Arrow keys leave the field for the list.
   */
  import { onMount } from "svelte";
  import { afterNavigate } from "$app/navigation";
  import { t } from "$lib/i18n";
  import { radioKeys } from "$lib/a11y/keys";
  import { fittingSize } from "$lib/home/field-size";
  import type { PlatformFilter } from "$lib/tools/catalog";

  let {
    query = $bindable(""),
    filter = $bindable<PlatformFilter>("all"),
    autofocus = false,
    hint,
    onsubmit,
  }: {
    query?: string;
    filter?: PlatformFilter;
    autofocus?: boolean;
    /** One line under the field: what the pointed tool does, or how many match. */
    hint: string;
    onsubmit?: () => void;
  } = $props();

  const FILTER_KEY = "libreget.tools.platform_filter";
  const FILTERS: { id: PlatformFilter; key: string }[] = [
    { id: "all", key: "tools.hub.filter_all" },
    { id: "cross", key: "tools.hub.filter_cross" },
    { id: "windows", key: "tools.hub.filter_windows" },
    { id: "macos", key: "tools.hub.filter_macos" },
    { id: "linux", key: "tools.hub.filter_linux" },
  ];

  // A search field keeps room for its clear button even while it is empty.
  const CLEAR_BUTTON = 24;
  const NARROW_SIZE = 32;
  let input = $state<HTMLInputElement | null>(null);
  let width = $state(600);
  let placeholder = $derived($t("tools.hub.search_short") as string);
  let tight = $derived(fittingSize(width - CLEAR_BUTTON, placeholder) < NARROW_SIZE);

  onMount(() => {
    try {
      const saved = localStorage.getItem(FILTER_KEY) as PlatformFilter | null;
      if (saved && FILTERS.some((f) => f.id === saved)) filter = saved;
    } catch {}
  });

  // SvelteKit moves focus to the page after navigating, so the field asks for it last.
  afterNavigate(() => {
    if (autofocus) input?.focus({ preventScroll: true });
  });

  function pick(id: PlatformFilter) {
    filter = id;
    try {
      localStorage.setItem(FILTER_KEY, id);
    } catch {}
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape" && query) {
      e.preventDefault();
      query = "";
    } else if (e.key === "Enter" && query.trim()) {
      e.preventDefault();
      onsubmit?.();
    }
  }
</script>

<div class="tools-bar">
  <input
    bind:this={input}
    type="search"
    data-tools-search
    aria-label={$t("tools.hub.search_placeholder")}
    bind:clientWidth={width}
    data-tight={tight}
    {placeholder}
    bind:value={query}
    onkeydown={onKey}
    autocomplete="off"
    spellcheck="false"
  />
  <div class="under">
    <p aria-live="polite">{hint}</p>
    <div class="segmented" role="radiogroup" use:radioKeys aria-label={$t("tools.hub.filter_label")}>
      {#each FILTERS as f (f.id)}
        <button
          type="button"
          class="segmented-btn"
          class:active={filter === f.id}
          role="radio"
          aria-checked={filter === f.id}
          tabindex={filter === f.id ? 0 : -1}
          onclick={() => pick(f.id)}
        >
          {$t(f.key)}
        </button>
      {/each}
    </div>
  </div>
</div>

<style>
  input {
    width: 100%;
    height: 72px;
    padding: 0;
    border: none;
    border-bottom: 3px solid var(--text);
    border-radius: 0;
    background: none;
    color: var(--text);
    font-family: var(--font-display);
    font-size: var(--text-poster-sm);
    font-weight: 750;
    letter-spacing: -0.04em;
    caret-color: var(--cta);
    outline: none;
  }

  input:focus {
    border-bottom-color: var(--accent);
  }

  input::placeholder {
    color: var(--text);
    opacity: 1;
  }

  input:focus::placeholder {
    color: var(--text-dim);
  }

  input::-webkit-search-cancel-button {
    -webkit-appearance: none;
    width: 20px;
    height: 20px;
    background: currentColor;
    clip-path: polygon(8% 0, 50% 42%, 92% 0, 100% 8%, 58% 50%, 100% 92%, 92% 100%, 50% 58%, 8% 100%, 0 92%, 42% 50%, 0 8%);
    cursor: pointer;
  }

  .under {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-4);
    padding-block-start: var(--space-3);
  }

  /* Two lines are always reserved so the index never moves under the pointer. */
  p {
    flex: 1;
    min-width: 0;
    height: 44px;
    margin: 0;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    font-size: var(--text-md);
    line-height: 22px;
    color: var(--text-muted);
  }

  .segmented {
    flex-shrink: 0;
  }

  @container tools (max-width: 640px) {
    input {
      font-size: var(--text-3xl);
    }

    input[data-tight="true"] {
      font-size: var(--text-2xl);
    }

    .under {
      flex-direction: column-reverse;
      gap: var(--space-2);
    }

    .segmented {
      max-width: 100%;
      overflow-x: auto;
      scrollbar-width: none;
    }

    p {
      flex: none;
      width: 100%;
    }
  }
</style>
