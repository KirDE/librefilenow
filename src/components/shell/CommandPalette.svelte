<script lang="ts">
  import { goto } from "$app/navigation";
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { translateBackendError } from "$lib/error-translate";
  import { downloadNow } from "$lib/home/quick-download";
  import { arrangePalette, linkInQuery, shortLink } from "$lib/shell/palette";
  import { queueExternalPrefill } from "$lib/stores/external-url-store.svelte";
  import { getSettings } from "$lib/stores/settings-store.svelte";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import { onMount } from "svelte";
  import { t } from "$lib/i18n";
  import {
    closeCommandPalette,
    getCommandPaletteItems,
    getCommandPaletteRecent,
    getCommandPaletteQuery,
    getCommandPaletteSelectedIndex,
    isCommandPaletteOpen,
    moveCommandPaletteSelection,
    runCommandPaletteSelected,
    setCommandPaletteQuery,
    setCommandPaletteSelectedIndex,
    type CommandPaletteItem,
  } from "$lib/stores/command-palette-store.svelte";

  let inputEl = $state<HTMLInputElement | null>(null);
  let listEl = $state<HTMLDivElement | null>(null);

  let open = $derived(isCommandPaletteOpen());
  let query = $derived(getCommandPaletteQuery());
  let selectedIndex = $derived(getCommandPaletteSelectedIndex());
  let allItems = $derived(getCommandPaletteItems());

  function openOnHome(link: string) {
    queueExternalPrefill({ action: "prefill", url: link, source: "palette" });
    void goto("/");
  }

  async function startDownload(link: string) {
    try {
      const { started, rule } = await downloadNow(link, getSettings());
      if (!started) return openOnHome(link);
      if (rule) showToast("info", $t("librebox.rule_applied", { name: rule }) as string);
      showToast("success", $t("librebox.added_to_downloads") as string);
    } catch (e) {
      const message = typeof e === "string" ? e : e instanceof Error ? e.message : "";
      showToast("error", message ? translateBackendError(message, $t) : ($t("common.error") as string));
    }
  }

  let link = $derived(linkInQuery(query));
  let filtered = $derived.by((): CommandPaletteItem[] => {
    if (link) {
      const target = link;
      const group = $t("command_palette.group_action") as string;
      return [
        { id: "link-download", icon: "downloads", group, label: $t("command_palette.download_link", { link: shortLink(target) }) as string, action: () => void startDownload(target) },
        { id: "link-home", icon: "settings", group, label: $t("command_palette.link_options") as string, action: () => openOnHome(target) },
      ];
    }
    return arrangePalette(allItems, query, getCommandPaletteRecent(), $t("command_palette.group_recent") as string);
  });

  // Group headers only when the list is unfiltered; a search result reads
  // better as one flat ranked list.
  let grouped = $derived.by(() => {
    if (query.trim()) return null;
    const map = new Map<string, number[]>();
    filtered.forEach((item, i) => {
      const list = map.get(item.group) ?? [];
      list.push(i);
      map.set(item.group, list);
    });
    return [...map.entries()];
  });

  let cameFrom: HTMLElement | null = null;

  $effect(() => {
    if (!open || !inputEl) return;
    cameFrom = document.activeElement as HTMLElement | null;
    inputEl.focus();
    inputEl.select();
    return () => cameFrom?.focus();
  });

  const optionId = (index: number) => `command-palette-option-${index}`;

  $effect(() => {
    if (selectedIndex >= filtered.length) {
      setCommandPaletteSelectedIndex(0);
    }
  });

  $effect(() => {
    if (!open || !listEl) return;
    const el = listEl.querySelector<HTMLElement>(`[data-index="${selectedIndex}"]`);
    el?.scrollIntoView({ block: "nearest" });
  });

  function onKeydown(e: KeyboardEvent) {
    if (!open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeCommandPalette();
      return;
    }
    // The search field is the only stop inside; the arrows move through the rows.
    if (e.key === "Tab") {
      e.preventDefault();
      inputEl?.focus();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveCommandPaletteSelection(1, filtered.length);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      moveCommandPaletteSelection(-1, filtered.length);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      runCommandPaletteSelected(filtered);
    }
  }

  onMount(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        import("$lib/stores/command-palette-store.svelte").then((m) => m.openCommandPalette());
      }
      onKeydown(e);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });
</script>

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
  <div class="mac-command-backdrop" role="presentation" onclick={() => closeCommandPalette()}>
    <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
    <div class="mac-command-palette" role="dialog" aria-modal="true" tabindex="-1" aria-label={$t("command_palette.open")} onclick={(e) => e.stopPropagation()}>
      <div class="mac-command-input-row">
        <LineIcon name="search" size={20} />
        <input
          bind:this={inputEl}
          class="mac-command-input"
          type="search"
          placeholder={$t("command_palette.placeholder")}
          value={query}
          oninput={(e) => setCommandPaletteQuery((e.target as HTMLInputElement).value)}
          spellcheck="false"
          autocomplete="off"
          role="combobox"
          aria-expanded="true"
          aria-controls="command-palette-list"
          aria-activedescendant={filtered.length > 0 ? optionId(selectedIndex) : undefined}
          aria-autocomplete="list"
        />
        <span class="kbd">esc</span>
      </div>
      <div class="mac-command-list" id="command-palette-list" role="listbox" bind:this={listEl}>
        {#if filtered.length === 0}
          <div class="mac-command-empty">{$t("command_palette.empty")}</div>
        {:else if grouped}
          {#each grouped as [group, indexes] (group)}
            <div class="mac-command-group">{group}</div>
            {#each indexes as i (filtered[i].id)}
              {@const item = filtered[i]}
              <button
                type="button"
                class="mac-command-item"
                class:selected={i === selectedIndex}
                role="option"
                id={optionId(i)}
                tabindex="-1"
                aria-selected={i === selectedIndex}
                data-index={i}
                onclick={() => runCommandPaletteSelected(filtered)}
                onmouseenter={() => setCommandPaletteSelectedIndex(i)}
              >
                <span class="mac-command-item-icon" aria-hidden="true">
                  <LineIcon name={item.icon ?? "tools"} size={18} />
                </span>
                <span class="mac-command-item-label">{item.label}</span>
                {#if item.detail}<span class="mac-command-item-detail">{item.detail}</span>{/if}
              </button>
            {/each}
          {/each}
        {:else}
          {#each filtered as item, i (item.id)}
            <button
              type="button"
              class="mac-command-item"
              class:selected={i === selectedIndex}
              role="option"
              id={optionId(i)}
              tabindex="-1"
              aria-selected={i === selectedIndex}
              data-index={i}
              onclick={() => runCommandPaletteSelected(filtered)}
              onmouseenter={() => setCommandPaletteSelectedIndex(i)}
            >
              <span class="mac-command-item-icon" aria-hidden="true">
                <LineIcon name={item.icon ?? "tools"} size={18} />
              </span>
              <span class="mac-command-item-label">{item.label}</span>
              {#if item.detail}<span class="mac-command-item-detail">{item.detail}</span>{/if}
              <span class="mac-command-item-group">{item.group}</span>
            </button>
          {/each}
        {/if}
      </div>
      <div class="mac-command-footer">
        <span><span class="kbd">↑</span><span class="kbd">↓</span> {$t("command_palette.navigate")}</span>
        <span><span class="kbd">↩</span> {$t("command_palette.select")}</span>
      </div>
    </div>
  </div>
{/if}
