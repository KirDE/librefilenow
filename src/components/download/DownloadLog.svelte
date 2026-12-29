<script lang="ts">
  /** The yt-dlp log of one download. It is read while this is on screen. */
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { t } from "$lib/i18n";
  import { showToast } from "$lib/stores/toast-store.svelte";

  type Props = { id: number; live?: boolean };
  let { id, live = true }: Props = $props();

  let lines = $state<string[]>([]);
  let loading = $state(true);
  let preEl: HTMLPreElement | null = $state(null);
  let atBottom = $state(true);

  async function refresh() {
    try {
      lines = await invoke<string[] | null>("get_download_log", { downloadId: id }) ?? [];
    } catch (_) {
      lines = [];
    }
    loading = false;
  }

  onMount(() => {
    void refresh();
  });

  $effect(() => {
    if (!live) return;
    const timer = setInterval(refresh, 1000);
    return () => {
      clearInterval(timer);
      // The last lines arrive when the download ends.
      void refresh();
    };
  });

  $effect(() => {
    if (atBottom && preEl && lines.length) {
      queueMicrotask(() => {
        if (preEl) preEl.scrollTop = preEl.scrollHeight;
      });
    }
  });

  function onScroll() {
    if (!preEl) return;
    const threshold = 12;
    atBottom = preEl.scrollHeight - preEl.scrollTop - preEl.clientHeight <= threshold;
  }

  async function copyLog() {
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast("success", $t("downloads.log.copied"));
    } catch (_) {
      showToast("error", $t("downloads.log.copy_failed"));
    }
  }
</script>

{#if lines.length > 0}
  <div class="log">
    <pre bind:this={preEl} onscroll={onScroll}>{lines.join("\n")}</pre>
    <button type="button" class="btn" onclick={copyLog}>{$t("downloads.log.copy")}</button>
  </div>
{:else if !loading}
  <p>{$t("downloads.log.empty")}</p>
{/if}

<style>
  .log {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
  }

  pre {
    width: 100%;
    max-height: 220px;
    margin: 0;
    padding: var(--space-3);
    overflow: auto;
    border-radius: var(--radius-sm);
    background: var(--fill-1);
    color: var(--text);
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    line-height: 1.55;
    white-space: pre-wrap;
    word-break: break-all;
    user-select: text;
  }

  p {
    margin: 0;
    font-size: var(--text-base);
    color: var(--text-muted);
  }
</style>
