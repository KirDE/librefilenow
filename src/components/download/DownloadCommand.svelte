<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { t } from "$lib/i18n";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import type { CommandRecord, DownloadStatus } from "$lib/stores/download-store.svelte";

  type Props = { id: number; command: CommandRecord | null | undefined; status: DownloadStatus };
  let { id, command, status }: Props = $props();

  let editing = $state(false);
  let text = $state("");
  let running = $state(false);
  let textarea: HTMLTextAreaElement | null = $state(null);

  let canEdit = $derived(!!command && (status === "error" || status === "complete"));
  let engineLabel = $derived.by(() => {
    if (!command) return "";
    if (command.overridden) return $t("downloads.command.engine_custom") as string;
    return command.engine;
  });

  async function copy() {
    if (!command) return;
    try {
      await navigator.clipboard.writeText(command.display);
      showToast("success", $t("downloads.command.copied"));
    } catch {
      showToast("error", $t("downloads.log.copy_failed"));
    }
  }

  function startEdit() {
    if (!command) return;
    text = command.display;
    editing = true;
    queueMicrotask(() => textarea?.focus());
  }

  function cancelEdit() {
    editing = false;
  }

  async function run() {
    const cmd = text.trim();
    if (!cmd || running) return;
    running = true;
    try {
      await invoke("retry_download_with_command", { downloadId: id, command: cmd });
      showToast("info", $t("downloads.command.requeued"));
      editing = false;
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e?.message ?? String(e);
      showToast("error", $t("downloads.command.invalid", { error: msg }));
    } finally {
      running = false;
    }
  }

  function onKeydown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void run();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancelEdit();
    }
  }
</script>

{#if command}
  <div class="command">
    <p class="cmd-title">
      {$t("downloads.command.title")} ({command.max_attempts > 1 && command.attempt > 1
        ? `${engineLabel}, ${$t("downloads.detail.attempt", { attempt: String(command.attempt), max: String(command.max_attempts) })}`
        : engineLabel})
    </p>
    {#if editing}
      <p class="cmd-hint">{$t("downloads.command.hint")}</p>
      <textarea
        bind:this={textarea}
        bind:value={text}
        class="input"
        rows="6"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        onkeydown={onKeydown}
        aria-label={$t("downloads.command.title")}
      ></textarea>
      <div class="cmd-actions">
        <button type="button" class="btn btn-primary" onclick={run} disabled={running || !text.trim()}>
          {#if running}<span class="spinner"></span>{/if}
          {$t("downloads.command.run")}
        </button>
        <button type="button" class="btn" onclick={cancelEdit} disabled={running}>
          {$t("downloads.command.cancel")}
        </button>
      </div>
    {:else}
      <pre class="cmd-code"><code>{command.display}</code></pre>
      <div class="cmd-actions">
        <button type="button" class="btn" onclick={copy}>{$t("downloads.command.copy")}</button>
        {#if canEdit}
          <button type="button" class="btn" onclick={startEdit}>{$t("downloads.command.edit")}</button>
        {/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  .command {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .cmd-title {
    margin: 0;
    font-size: var(--text-base);
    font-weight: 600;
    color: var(--text);
  }

  .cmd-code {
    max-height: 160px;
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

  .cmd-hint {
    margin: 0;
    font-size: var(--text-sm);
    line-height: var(--leading-sm);
    color: var(--text-muted);
  }

  textarea {
    min-height: 112px;
    font-family: var(--font-mono);
    resize: vertical;
  }

  .cmd-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
