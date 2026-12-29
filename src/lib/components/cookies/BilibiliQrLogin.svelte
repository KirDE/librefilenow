<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { toBody } from "$lib/to-body";
  import { invoke } from "@tauri-apps/api/core";
  import { t } from "$lib/i18n";

  type QrSession = {
    qrcode_key: string;
    login_url: string;
    qrcode_svg: string;
  };

  type QrPollStatus =
    | { status: "pending" }
    | { status: "scanned" }
    | { status: "success"; slug: string; uname: string; mid: number; is_vip: boolean }
    | { status: "expired" }
    | { status: "cancelled" };

  type Props = {
    open: boolean;
    onClose: () => void;
    onSuccess: (slug: string, uname: string) => void;
  };

  let { open, onClose, onSuccess }: Props = $props();

  let session = $state<QrSession | null>(null);
  let polling = $state(false);
  let phase = $state<"loading" | "pending" | "scanned" | "expired" | "error">("loading");
  let errorMessage = $state("");
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let cancelled = false;

  async function start() {
    cancelled = false;
    phase = "loading";
    errorMessage = "";
    try {
      session = await invoke<QrSession>("bilibili_qr_generate", {
        userAgent: null,
      });
      phase = "pending";
      beginPolling();
    } catch (e) {
      const key = typeof e === "string" ? e : "errors.bilibili.network_failed";
      errorMessage = ($t(key) as string) || ($t("settings.cookies.bilibili.login_error_generic") as string);
      phase = "error";
    }
  }

  function beginPolling() {
    stopPolling();
    polling = true;
    pollTimer = setInterval(async () => {
      if (cancelled || !session) return;
      try {
        const result = await invoke<QrPollStatus>("bilibili_qr_poll", {
          qrcodeKey: session.qrcode_key,
          userAgent: null,
        });
        if (result.status === "pending") {
          phase = "pending";
        } else if (result.status === "scanned") {
          phase = "scanned";
        } else if (result.status === "success") {
          stopPolling();
          onSuccess(result.slug, result.uname);
        } else if (result.status === "expired") {
          stopPolling();
          phase = "expired";
        } else if (result.status === "cancelled") {
          stopPolling();
          phase = "expired";
        }
      } catch (e) {
        const key = typeof e === "string" ? e : "errors.bilibili.network_failed";
        errorMessage = ($t(key) as string) || "";
      }
    }, 2000);
  }

  function stopPolling() {
    polling = false;
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function handleClose() {
    cancelled = true;
    stopPolling();
    session = null;
    phase = "loading";
    errorMessage = "";
    onClose();
  }

  $effect(() => {
    if (open) {
      start();
    } else {
      stopPolling();
    }
  });
</script>

{#if open}
  <div
    class="cookie-overlay"
    use:toBody
    onclick={(e) => {
      if (e.target === e.currentTarget) handleClose();
    }}
    onkeydown={(e) => {
      if (e.key === "Escape") handleClose();
    }}
    role="presentation"
  >
    <div class="sheet cookie-sheet" role="dialog" aria-modal="true" aria-label={$t("settings.cookies.bilibili.login_qr_title") as string}>
      <header class="sheet-head">
        <h2 class="sheet-title">{$t("settings.cookies.bilibili.login_qr_title")}</h2>
        <button type="button" class="btn btn-icon btn-sm" onclick={handleClose} aria-label={$t("settings.cookies.bilibili.login_close") as string}><LineIcon name="close" size={16} /></button>
      </header>

      <div class="sheet-body body">
        <p>{$t("settings.cookies.bilibili.login_qr_subtitle")}</p>
        {#if phase === "loading"}
          <div class="loading-state">
            <div class="spinner" aria-hidden="true"></div>
          </div>
        {:else if phase === "error"}
          <div class="error-state">
            <p class="err-msg">{errorMessage}</p>
            <button type="button" class="btn btn-primary" onclick={start}>
              {$t("settings.cookies.bilibili.login_qr_regenerate")}
            </button>
          </div>
        {:else if phase === "expired"}
          <div class="expired-state">
            <p>{$t("settings.cookies.bilibili.login_qr_expired")}</p>
            <button type="button" class="btn btn-primary" onclick={start}>
              {$t("settings.cookies.bilibili.login_qr_regenerate")}
            </button>
          </div>
        {:else if session}
          <div class="qr-wrap" data-phase={phase}>
            {@html session.qrcode_svg}
          </div>
          <p class="status" data-phase={phase}>
            {#if phase === "scanned"}
              {$t("settings.cookies.bilibili.login_qr_scanned")}
            {:else}
              {$t("settings.cookies.bilibili.login_qr_pending")}
            {/if}
          </p>
        {/if}
      </div>

      <footer class="sheet-foot">
        <button type="button" class="btn" onclick={handleClose}>
          {$t("settings.cookies.bilibili.login_cancel")}
        </button>
      </footer>
    </div>
  </div>
{/if}

<style>
  .cookie-sheet {
    display: flex;
    flex-direction: column;
    width: min(420px, 100%);
    max-height: min(80vh, 100%);
  }

  .body {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-4);
  }

  .body p {
    margin: 0;
    font-size: var(--text-base);
    line-height: 1.5;
    text-align: center;
  }

  .qr-wrap {
    display: grid;
    place-items: center;
    width: 260px;
    height: 260px;
    padding: 12px;
    /* A phone camera needs dark modules on white in every theme. */
    background: white;
    border-radius: var(--radius-md);
  }

  .qr-wrap[data-phase="scanned"] {
    opacity: 0.45;
  }

  .qr-wrap :global(svg) {
    width: 100%;
    height: 100%;
  }

  .loading-state,
  .expired-state,
  .error-state {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: var(--space-3);
    min-height: 200px;
  }

  .err-msg {
    color: var(--danger);
  }
</style>
