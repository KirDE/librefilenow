<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { goto } from "$app/navigation";
  import { open as openExternal } from "@tauri-apps/plugin-shell";
  import { t } from "$lib/i18n";
  import { translateBackendError } from "$lib/error-translate";

  type Remedy =
    | "import_cookies"
    | "use_impersonation"
    | "set_up_pot_provider"
    | "switch_player_client"
    | "wait_and_retry"
    | "free_disk_space"
    | "update_ytdlp"
    | "none";

  type Diagnosis = { cause_key: string; remedy: Remedy; detail: string | null };

  let { error, onRetry }: { error: string; onRetry?: () => void } = $props();

  let diagnosis = $state<Diagnosis | null>(null);
  let updating = $state(false);
  let updated = $state(false);

  const RETRY_REMEDIES: Remedy[] = ["use_impersonation", "switch_player_client", "wait_and_retry"];
  const POT_GUIDE_URL = "https://github.com/yt-dlp/yt-dlp/wiki/PO-Token-Guide";

  $effect(() => {
    const stderr = error;
    if (!stderr) {
      diagnosis = null;
      return;
    }
    invoke<Diagnosis | null>("diagnose_download_error", { stderr })
      .then((d) => (diagnosis = d))
      .catch(() => (diagnosis = null));
  });

  let translated = $derived(translateBackendError(error, $t));
  let showRaw = $derived(translated !== error);

  async function updateYtdlp() {
    updating = true;
    try {
      await invoke("install_dependency", { name: "yt-dlp" });
      updated = true;
    } catch {}
    updating = false;
  }
</script>

<div class="root-cause" role="note">
  {#if diagnosis}
    <div class="root-cause-row">
      <span class="root-cause-text">{$t(diagnosis.cause_key)}</span>
      {#if diagnosis.remedy === "import_cookies"}
        <button class="btn" onclick={() => goto("/settings?tab=cookies")}>
          {$t("error.remedy.import_cookies")}
        </button>
      {:else if diagnosis.remedy === "set_up_pot_provider"}
        <button class="btn" onclick={() => openExternal(POT_GUIDE_URL)}>
          {$t("error.remedy.pot_guide")}
        </button>
      {:else if diagnosis.remedy === "update_ytdlp"}
        {#if updated}
          <span class="root-cause-done">{$t("error.remedy.updated")}</span>
          {#if onRetry}
            <button class="btn" onclick={onRetry}>{$t("error.remedy.retry")}</button>
          {/if}
        {:else}
          <button class="btn" class:loading={updating} onclick={updateYtdlp} disabled={updating}>
            {#if updating}<span class="spinner"></span>{/if}
            {$t("error.remedy.update_ytdlp")}
          </button>
        {/if}
      {:else if RETRY_REMEDIES.includes(diagnosis.remedy) && onRetry}
        <button class="btn" onclick={onRetry}>{$t("error.remedy.retry")}</button>
      {/if}
    </div>
    <details class="root-cause-details">
      <summary>{$t("downloads.error_details")}</summary>
      <code>{error}</code>
    </details>
  {:else}
    <span class="root-cause-text root-cause-text--plain">{translated}</span>
    {#if showRaw}
      <details class="root-cause-details">
        <summary>{$t("downloads.error_details")}</summary>
        <code>{error}</code>
      </details>
    {/if}
  {/if}
</div>

<style>
  .root-cause {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding-block: var(--space-1);
  }

  .root-cause-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
  }

  .root-cause-text {
    font-size: var(--text-base);
    font-weight: 550;
    color: var(--danger);
  }

  .root-cause-done {
    font-size: var(--text-base);
    color: var(--success);
  }

  summary {
    display: inline-flex;
    align-items: center;
    min-height: 28px;
    font-size: var(--text-sm);
    font-weight: 500;
    color: var(--text-muted);
    cursor: pointer;
    list-style: none;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary:hover {
    color: var(--text);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  code {
    display: block;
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
</style>
