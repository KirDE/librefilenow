<script lang="ts">
  import { isMac } from "$lib/platform";
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { onMount } from "svelte";
  import { t } from "$lib/i18n";
  import { getSettings } from "$lib/stores/settings-store.svelte";
  import DialogContainer from "./DialogContainer.svelte";

  let isOpen = $state(false);

  const settings = $derived(getSettings());
  const globalHotkey = $derived(settings?.download.hotkey_binding || "Ctrl+Shift+D");

  type Shortcut = { keysKey?: string; keys?: string; labelKey: string };
  type Section = { titleKey: string; items: Shortcut[] };

  const sections = $derived<Section[]>([
    {
      titleKey: "shortcuts.section_application",
      items: [
        { keys: globalHotkey, labelKey: "shortcuts.paste_url" },
        { keys: "Ctrl+?", labelKey: "shortcuts.show_shortcuts" },
        { keys: "Ctrl+,", labelKey: "shortcuts.open_settings" },
        { keys: "Ctrl+F", labelKey: "shortcuts.search_settings" },
      ],
    },
    {
      titleKey: "shortcuts.section_downloads",
      items: [
        { keys: "Enter", labelKey: "shortcuts.start_download" },
        { keys: "Esc", labelKey: "shortcuts.cancel_dialog" },
      ],
    },
    {
      titleKey: "shortcuts.section_navigation",
      items: [
        { keys: "Ctrl+1", labelKey: "shortcuts.nav_home" },
        { keys: "Ctrl+2", labelKey: "shortcuts.nav_downloads" },
      ],
    },
  ]);

  function open() {
    isOpen = true;
  }

  function close() {
    isOpen = false;
  }

  function onKey(e: KeyboardEvent) {
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName?.toLowerCase();
    const isEditable =
      tag === "input" ||
      tag === "textarea" ||
      tag === "select" ||
      target?.isContentEditable;
    if (isEditable) return;

    if (e.ctrlKey && !e.altKey && !e.metaKey && (e.key === "?" || e.key === "/")) {
      e.preventDefault();
      isOpen ? close() : open();
      return;
    }
    if (!e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && e.key === "?") {
      e.preventDefault();
      isOpen ? close() : open();
    }
  }

  onMount(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function keyTokens(combo: string): string[] {
    return combo
      .split("+")
      .map((k) => k.trim())
      .filter(Boolean)
      .map((k) => (k === "CommandOrControl" || k === "CmdOrCtrl" ? (isMac() ? "Cmd" : "Ctrl") : k));
  }
</script>

<DialogContainer bind:isOpen onClose={close} titleId="shortcuts-dialog-title">
  <header class="sheet-head">
    <h2 id="shortcuts-dialog-title" class="sheet-title">{$t("shortcuts.title")}</h2>
    <button type="button" class="btn btn-icon" onclick={close} aria-label={$t("common.close")}>
      <LineIcon name="close" size={16} />
    </button>
  </header>
  <div class="sheet-body">
    {#each sections as section}
      <section>
        <h3>{$t(section.titleKey)}</h3>
        <ul class="sheet-list">
          {#each section.items as s}
            <li>
              <span>{$t(s.labelKey)}</span>
              <span class="keys">
                {#each keyTokens(s.keys ?? "") as token}
                  <kbd class="kbd">{token}</kbd>
                {/each}
              </span>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  </div>
</DialogContainer>

<style>
  .sheet-body {
    padding-block-end: var(--space-5);
  }

  h3 {
    margin: 0 0 var(--space-2);
    font-size: var(--text-md);
    font-weight: 650;
    color: var(--text);
  }

  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    min-height: 36px;
    font-size: var(--text-base);
  }

  .keys {
    display: inline-flex;
    gap: var(--space-1);
  }
</style>
