<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { listen } from "@tauri-apps/api/event";
  import { open } from "@tauri-apps/plugin-dialog";
  import { onMount } from "svelte";
  import { t } from "$lib/i18n";
  import { showToast } from "$lib/stores/toast-store.svelte";

  let { onClose }: { onClose: () => void } = $props();

  type SendState =
    | { kind: "idle" }
    | { kind: "sending"; code: string; fileName: string; fileSize: number; progress: number; status: string; sentBytes: number; speed: number; paused: boolean }
    | { kind: "complete"; code: string; fileName: string }
    | { kind: "error"; message: string };

  let sendState: SendState = $state({ kind: "idle" });
  let dialogEl: HTMLDialogElement | null = $state(null);
  let unlisten: (() => void) | null = null;
  let unlistenComplete: (() => void) | null = null;

  onMount(() => {
    dialogEl?.showModal();

    listen<{ code: string; progress: number; status: string; sent_bytes: number; total_bytes: number; speed_bytes_per_sec: number }>("p2p-send-progress", (event) => {
      if (sendState.kind === "sending" && sendState.code === event.payload.code) {
        sendState = {
          ...sendState,
          progress: event.payload.progress,
          status: event.payload.status,
          sentBytes: event.payload.sent_bytes,
          speed: event.payload.speed_bytes_per_sec,
          paused: event.payload.status === "paused",
        };
      }
    }).then(fn => { unlisten = fn; });

    listen<{ code: string; success: boolean; error?: string }>("p2p-send-complete", (event) => {
      if (sendState.kind !== "sending" || sendState.code !== event.payload.code) return;
      if (event.payload.success) {
        sendState = { kind: "complete", code: sendState.code, fileName: sendState.fileName };
      } else {
        sendState = { kind: "error", message: event.payload.error ?? $t("p2p.send_failed") };
      }
    }).then(fn => { unlistenComplete = fn; });

    return () => {
      unlisten?.();
      unlistenComplete?.();
    };
  });

  async function selectAndSend() {
    const selected = await open({
      multiple: false,
      title: $t("p2p.select_file"),
    });
    if (!selected) return;

    try {
      const result = await invoke<{ code: string; file_name: string; file_size: number }>("p2p_send_file", {
        filePath: selected,
      });

      sendState = {
        kind: "sending",
        code: result.code,
        fileName: result.file_name,
        fileSize: result.file_size,
        progress: 0,
        status: "waiting_for_receiver",
        sentBytes: 0,
        speed: 0,
        paused: false,
      };
    } catch (e: any) {
      sendState = { kind: "error", message: typeof e === "string" ? e : e.message ?? $t("p2p.send_failed") };
    }
  }

  async function togglePause() {
    if (sendState.kind !== "sending") return;
    try {
      if (sendState.paused) {
        await invoke("p2p_resume_send", { code: sendState.code });
        sendState = { ...sendState, paused: false };
      } else {
        await invoke("p2p_pause_send", { code: sendState.code });
        sendState = { ...sendState, paused: true };
      }
    } catch {}
  }

  async function cancelSend() {
    if (sendState.kind === "sending") {
      try {
        await invoke("p2p_cancel_send", { code: sendState.code });
      } catch {}
    }
    handleClose();
  }

  function copyCode() {
    if (sendState.kind === "sending" || sendState.kind === "complete") {
      const fullCode = `p2p:${sendState.code}`;
      navigator.clipboard.writeText(fullCode);
      showToast("info", $t("p2p.code_copied"));
    }
  }

  function handleClose() {
    dialogEl?.close();
    onClose();
  }

  function getStatusLabel(status: string): string {
    switch (status) {
      case "waiting_for_receiver": return $t("p2p.waiting_for_receiver");
      case "transferring": return $t("p2p.transferring");
      case "paused": return $t("p2p.paused");
      case "complete": return $t("p2p.transfer_complete");
      default: return status;
    }
  }

  function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  function formatSpeed(bytesPerSec: number): string {
    if (bytesPerSec <= 0) return "0 KB/s";
    if (bytesPerSec < 1024 * 1024) return `${(bytesPerSec / 1024).toFixed(0)} KB/s`;
    return `${(bytesPerSec / (1024 * 1024)).toFixed(1)} MB/s`;
  }

  function formatEta(remaining: number, speed: number): string {
    if (speed <= 0 || remaining <= 0) return "";
    const secs = Math.ceil(remaining / speed);
    if (secs < 60) return `~${secs}s`;
    if (secs < 3600) return `~${Math.floor(secs / 60)}m ${secs % 60}s`;
    return `~${Math.floor(secs / 3600)}h ${Math.floor((secs % 3600) / 60)}m`;
  }

  function handleBackdropClick(e: MouseEvent) {
    if (e.target === dialogEl) {
      if (sendState.kind === "sending") return;
      handleClose();
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog
  bind:this={dialogEl}
  class="sheet"
  aria-labelledby="p2p-dialog-title"
  aria-modal="true"
  onclick={handleBackdropClick}
  onkeydown={(e) => { if (e.key === "Escape" && sendState.kind !== "sending") handleClose(); }}
>
  <div class="sheet-content">
    <header class="sheet-head">
      <h2 id="p2p-dialog-title" class="sheet-title">
        {sendState.kind === "complete" ? $t("p2p.transfer_complete") : $t("p2p.send_title")}
      </h2>
      {#if sendState.kind !== "sending"}
        <button type="button" class="btn btn-icon" onclick={handleClose} aria-label={$t("common.close")}>
          <LineIcon name="close" size={18} />
        </button>
      {/if}
    </header>

    {#if sendState.kind === "idle"}
      <div class="sheet-body">
        <p>{$t("p2p.send_description")}</p>
      </div>
      <footer class="sheet-foot">
        <button type="button" class="btn btn-lg btn-primary" onclick={selectAndSend}>{$t("p2p.select_file")}</button>
      </footer>
    {:else if sendState.kind === "sending"}
      <div class="sheet-body">
        <div class="file">
          <span class="file-name">{sendState.fileName}</span>
          <span>{formatBytes(sendState.fileSize)}</span>
        </div>
        <div class="code">
          <span class="label">{$t("p2p.share_code")}</span>
          <button type="button" class="code-value" onclick={copyCode} title={$t("p2p.click_to_copy")}>{sendState.code}</button>
          <span class="hint">{$t("p2p.share_hint")}</span>
        </div>
        {#if sendState.status === "transferring" || sendState.status === "paused"}
          <div class="transfer">
            <strong>{sendState.progress.toFixed(1)}%</strong>
            <span>{formatBytes(sendState.sentBytes)} / {formatBytes(sendState.fileSize)}</span>
            {#if sendState.paused}
              <span>{$t("p2p.paused")}</span>
            {:else}
              <span>{formatSpeed(sendState.speed)}</span>
              {#if sendState.speed > 0}
                <span>{formatEta(sendState.fileSize - sendState.sentBytes, sendState.speed)}</span>
              {/if}
            {/if}
          </div>
          <div class="progress">
            <div class="progress-fill" class:paused={sendState.paused} style:width="{Math.min(sendState.progress, 100)}%"></div>
          </div>
        {:else}
          <p class="waiting" role="status"><span class="spinner" aria-hidden="true"></span>{getStatusLabel(sendState.status)}</p>
        {/if}
      </div>
      <footer class="sheet-foot">
        <button type="button" class="btn btn-lg" onclick={cancelSend}>{$t("common.cancel")}</button>
        {#if sendState.status === "transferring" || sendState.status === "paused"}
          <button type="button" class="btn btn-lg" onclick={togglePause}>
            {sendState.paused ? $t("p2p.resume") : $t("p2p.pause")}
          </button>
        {/if}
      </footer>
    {:else if sendState.kind === "complete"}
      <div class="sheet-body">
        <span class="file-name">{sendState.fileName}</span>
      </div>
      <footer class="sheet-foot">
        <button type="button" class="btn btn-lg btn-primary" onclick={handleClose}>{$t("common.close")}</button>
      </footer>
    {:else if sendState.kind === "error"}
      <div class="sheet-body">
        <div class="notice notice-danger" role="alert"><div class="notice-body">{sendState.message}</div></div>
      </div>
      <footer class="sheet-foot">
        <button type="button" class="btn btn-lg" onclick={handleClose}>{$t("common.close")}</button>
        <button type="button" class="btn btn-lg btn-primary" onclick={selectAndSend}>{$t("p2p.try_again")}</button>
      </footer>
    {/if}
  </div>
</dialog>

<style>
  .code {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding-block: var(--space-4);
    border-block: 3px solid var(--text);
    color: var(--text);
  }

  .code-value {
    padding: 0;
    border: none;
    background: none;
    color: var(--accent-hi);
    font-family: var(--font-mono);
    font-size: var(--text-xl);
    font-weight: 500;
    text-align: start;
    overflow-wrap: anywhere;
  }

  button.code-value {
    cursor: pointer;
  }

  button.code-value:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
  }

  button.code-value:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 4px;
  }

  .label {
    font-size: var(--text-base);
    font-weight: 600;
  }

  .hint {
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .file,
  .transfer {
    display: flex;
    align-items: baseline;
    gap: var(--space-4);
    font-size: var(--text-base);
    font-variant-numeric: tabular-nums;
  }

  .file {
    justify-content: space-between;
  }

  .file-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--font-mono);
    font-size: var(--text-base);
    color: var(--text);
  }

  .transfer strong {
    font-family: var(--font-display);
    font-size: var(--text-3xl);
    line-height: 1;
    letter-spacing: var(--track-tight);
    color: var(--text);
  }

  .waiting {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
</style>
