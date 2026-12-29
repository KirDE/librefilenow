<script lang="ts">
  import { platformDisplayName } from "$lib/platform-display-names";
  import { onMount } from "svelte";
  import { listen } from "@tauri-apps/api/event";
  import { invoke } from "@tauri-apps/api/core";
  import DialogContainer from "./DialogContainer.svelte";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import { t } from "$lib/i18n";

  type RecoveryItem = {
    id: number;
    url: string;
    title: string;
    platform: string;
    output_dir: string;
    download_mode: string | null;
    quality: string | null;
    format_id: string | null;
    referer: string | null;
  };

  let isOpen = $state(false);
  let items = $state<RecoveryItem[]>([]);
  let busy = $state(false);

  async function loadItems() {
    try {
      const fetched = await invoke<RecoveryItem[]>("get_recovery_items");
      if (fetched.length > 0) {
        items = fetched;
        isOpen = true;
      }
    } catch {}
  }

  onMount(() => {
    let unlisten: (() => void) | undefined;
    listen<{ count: number }>("recovery-available", () => {
      loadItems();
    }).then((fn) => {
      unlisten = fn;
    });
    loadItems();
    return () => {
      unlisten?.();
    };
  });

  async function discard() {
    if (busy) return;
    busy = true;
    try {
      await invoke("discard_recovery");
      items = [];
      isOpen = false;
    } finally {
      busy = false;
    }
  }

  async function restore() {
    if (busy) return;
    busy = true;
    try {
      const restored = await invoke<number>("restore_recovery");
      showToast("info", $t("recovery.restored", { values: { count: restored } }));
      items = [];
      isOpen = false;
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? "";
      if (msg) showToast("error", msg);
    } finally {
      busy = false;
    }
  }
</script>

<DialogContainer bind:isOpen titleId="recovery-title" onClose={discard}>
  <header class="sheet-head">
    <h2 id="recovery-title" class="sheet-title">{$t("recovery.title")}</h2>
  </header>
  <div class="sheet-body">
    <p>{$t("recovery.message", { values: { count: items.length } })}</p>
    {#if items.length > 0}
      <ul class="sheet-list">
        {#each items.slice(0, 5) as item (item.id)}
          <li class="item">
            <span class="item-title">{item.title}</span>
            <span>{platformDisplayName(item.platform)}</span>
          </li>
        {/each}
        {#if items.length > 5}
          <li class="item">{$t("recovery.more", { values: { count: items.length - 5 } })}</li>
        {/if}
      </ul>
    {/if}
  </div>
  <footer class="sheet-foot">
    <button type="button" class="btn btn-lg" onclick={discard} disabled={busy}>{$t("recovery.discard")}</button>
    <button type="button" class="btn btn-lg btn-primary" onclick={restore} disabled={busy}>{$t("recovery.restore")}</button>
  </footer>
</DialogContainer>

<style>
  .item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    min-height: 36px;
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .item-title {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--text);
  }
</style>
