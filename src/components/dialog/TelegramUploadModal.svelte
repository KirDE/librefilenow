<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { open as openFileDialog } from "@tauri-apps/plugin-dialog";
  import { t } from "$lib/i18n";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import { formatBytes } from "$lib/stores/download-store.svelte";
  import {
    telegramUploadFile,
    calculateTelegramChunks,
    translateTelegramError,
    type TelegramUploadTier,
    type TelegramSendAsMode,
    type TelegramChat,
    telegramGetChats,
  } from "$lib/telegram-bridge";
  import { onMount } from "svelte";

  let {
    open = false,
    filePath = "",
    fileSize = 0,
    defaultName = "",
    defaultThumb = null as string | null,
    onClose = () => {},
  }: {
    open?: boolean;
    filePath?: string;
    fileSize?: number;
    defaultName?: string;
    defaultThumb?: string | null;
    onClose?: () => void;
  } = $props();

  type AuthMode = "user_session" | "bot_token";
  let authMode = $state<AuthMode>("user_session");

  let botToken = $state("");
  let destChatId = $state("");
  let customFileName = $state("");
  let customThumbPath = $state<string | null>(null);
  let caption = $state("");
  let tier = $state<TelegramUploadTier>("free");
  let sendAs = $state<TelegramSendAsMode>("video");

  let chats = $state<TelegramChat[]>([]);
  let loadingChats = $state(false);
  let selectedChatId = $state<number | null>(null);

  let uploading = $state(false);
  let uploadSuccess = $state(false);
  let uploadError = $state<string | null>(null);

  function autoDetectSendAs(fileNameOrPath: string): TelegramSendAsMode {
    const ext = fileNameOrPath.split(".").pop()?.toLowerCase() ?? "";
    if (["mp4", "mkv", "avi", "mov", "webm", "flv", "m4v"].includes(ext)) return "video";
    if (["mp3", "m4a", "flac", "aac", "ogg", "wav", "opus"].includes(ext)) return "audio";
    return "document";
  }

  function onKeydown(e: KeyboardEvent) {
    if (open && e.key === "Escape" && !uploading) {
      e.preventDefault();
      onClose();
    }
  }

  onMount(() => {
    window.addEventListener("keydown", onKeydown);
    return () => window.removeEventListener("keydown", onKeydown);
  });

  $effect(() => {
    if (open) {
      customFileName = defaultName || filePath.split(/[/\\]/).pop() || "";
      customThumbPath = defaultThumb || null;
      sendAs = autoDetectSendAs(customFileName || filePath);
      uploading = false;
      uploadSuccess = false;
      uploadError = null;
      if (authMode === "user_session" && chats.length === 0) {
        loadUserChats();
      }
    }
  });

  async function loadUserChats() {
    loadingChats = true;
    try {
      chats = await telegramGetChats();
      if (chats.length > 0) {
        selectedChatId = chats[0].id;
      }
    } catch {
      // User session might not be logged in
    } finally {
      loadingChats = false;
    }
  }

  let chunkAnalysis = $derived(calculateTelegramChunks(fileSize, tier));

  async function pickThumbnail() {
    try {
      const selected = await openFileDialog({
        title: $t("telegram.pick_thumbnail") as string,
        filters: [{ name: "Images", extensions: ["jpg", "jpeg", "png", "webp"] }],
        multiple: false,
      });
      if (selected && typeof selected === "string") {
        customThumbPath = selected;
      }
    } catch (e) {
      console.warn("pick thumbnail error", e);
    }
  }

  function clearThumbnail() {
    customThumbPath = null;
  }

  function normalizeTargetChat(input: string): string {
    let trimmed = input.trim();
    if (trimmed.startsWith("https://t.me/")) {
      const parts = trimmed.replace("https://t.me/", "").split("/");
      return "@" + parts[0];
    }
    if (trimmed.startsWith("t.me/")) {
      const parts = trimmed.replace("t.me/", "").split("/");
      return "@" + parts[0];
    }
    return trimmed;
  }

  function validateBotToken(token: string): boolean {
    return /^\d+:[A-Za-z0-9_-]+$/.test(token.trim());
  }

  async function handleUpload() {
    if (!filePath.trim()) {
      uploadError = $t("telegram.error_no_file") as string;
      return;
    }

    const rawTarget = authMode === "bot_token"
      ? destChatId
      : (selectedChatId ? String(selectedChatId) : destChatId);

    const targetChat = normalizeTargetChat(rawTarget);

    if (!targetChat) {
      uploadError = $t("telegram.error_no_chat") as string;
      return;
    }
    if (authMode === "bot_token") {
      if (!botToken.trim()) {
        uploadError = $t("telegram.error_no_bot_token") as string;
        return;
      }
      if (!validateBotToken(botToken)) {
        uploadError = $t("telegram.error_invalid_bot_token") as string;
        return;
      }
    }

    uploading = true;
    uploadError = null;
    uploadSuccess = false;

    try {
      const res = await telegramUploadFile({
        filePath,
        destChatId: targetChat,
        customFileName: customFileName.trim() || undefined,
        customThumbnailPath: customThumbPath || undefined,
        caption: caption.trim() || undefined,
        botToken: authMode === "bot_token" ? botToken.trim() : undefined,
        tier,
        sendAs,
      });

      if (res.success || res.messageId) {
        uploadSuccess = true;
        showToast("success", $t("telegram.upload_success") as string);
        setTimeout(() => {
          onClose();
        }, 1200);
      } else {
        uploadError = $t("telegram.upload_failed") as string;
      }
    } catch (e: any) {
      const rawErr = typeof e === "string" ? e : e.message ?? ($t("telegram.upload_failed") as string);
      uploadError = translateTelegramError(rawErr, (key) => $t(key) as string);
      showToast("error", uploadError);
    } finally {
      uploading = false;
    }
  }
</script>

{#if open}
  <div class="dialog-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget && !uploading) onClose(); }}>
    <div class="card" role="dialog" aria-modal="true" aria-labelledby="tg-upload-title">
      <header class="sheet-head">
        <h2 id="tg-upload-title" class="sheet-title">{$t('telegram.upload_title')}</h2>
        <button type="button" class="btn btn-icon" onclick={onClose} disabled={uploading} aria-label={$t("common.close")}>
          <LineIcon name="close" size={16} />
        </button>
      </header>

      <div class="sheet-body">
        <div class="segmented" role="tablist">
          <button
            type="button"
            class="segmented-btn"
            class:active={authMode === "user_session"}
            onclick={() => { authMode = "user_session"; if (chats.length === 0) loadUserChats(); }}
            role="tab"
            aria-selected={authMode === "user_session"}
          >
            {$t('telegram.auth_user_session')}
          </button>
          <button
            type="button"
            class="segmented-btn"
            class:active={authMode === "bot_token"}
            onclick={() => { authMode = "bot_token"; }}
            role="tab"
            aria-selected={authMode === "bot_token"}
          >
            {$t('telegram.auth_bot_token')}
          </button>
        </div>

        {#if authMode === "user_session"}
          <div class="field">
            <label class="field-label" for="tg-chat-select">{$t('telegram.destination_chat')}</label>
            {#if loadingChats}
              <div class="field-hint">{$t('common.loading')}</div>
            {:else if chats.length > 0}
              <select id="tg-chat-select" class="input" bind:value={selectedChatId}>
                {#each chats as chat (chat.id)}
                  <option value={chat.id}>{chat.title} ({chat.chat_type})</option>
                {/each}
              </select>
            {:else}
              <input
                id="tg-chat-select"
                type="text"
                class="input"
                placeholder={$t('telegram.dest_placeholder')}
                bind:value={destChatId}
              />
              <span class="field-hint">{$t('telegram.user_session_hint')}</span>
            {/if}
          </div>
        {:else}
          <div class="field">
            <label class="field-label" for="tg-bot-token">{$t('telegram.bot_token_label')}</label>
            <input
              id="tg-bot-token"
              type="password"
              class="input"
              placeholder="123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ"
              bind:value={botToken}
            />
          </div>
          <div class="field">
            <label class="field-label" for="tg-bot-chat">{$t('telegram.bot_chat_id_label')}</label>
            <input
              id="tg-bot-chat"
              type="text"
              class="input"
              placeholder="@channel_username, chat_id or -100123456789"
              bind:value={destChatId}
            />
          </div>
        {/if}

        <div class="field" role="radiogroup" aria-label={$t('telegram.send_as_label') as string}>
          <span class="field-label">{$t('telegram.send_as_label')}</span>
          <div class="segmented">
            <button
              type="button"
            class="segmented-btn"
              class:active={sendAs === "video"}
              onclick={() => { sendAs = "video"; }}
            >
              {$t('telegram.send_as_video')}
            </button>
            <button
              type="button"
            class="segmented-btn"
              class:active={sendAs === "document"}
              onclick={() => { sendAs = "document"; }}
            >
              {$t('telegram.send_as_document')}
            </button>
            <button
              type="button"
            class="segmented-btn"
              class:active={sendAs === "audio"}
              onclick={() => { sendAs = "audio"; }}
            >
              {$t('telegram.send_as_audio')}
            </button>
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="tg-filename">{$t('telegram.custom_filename_label')}</label>
          <input
            id="tg-filename"
            type="text"
            class="input"
            bind:value={customFileName}
            placeholder="video_name.mp4"
          />
          <span class="field-hint">{$t('telegram.custom_filename_hint')}</span>
        </div>

        <div class="field">
          <label class="field-label" for="tg-thumb-btn">{$t('telegram.custom_thumbnail_label')}</label>
          <div class="thumb-row">
            {#if customThumbPath}
              <span class="thumb-path" title={customThumbPath}>{customThumbPath.split(/[/\\]/).pop()}</span>
              <button class="btn" onclick={clearThumbnail}>{$t('common.remove')}</button>
            {:else}
              <button id="tg-thumb-btn" class="btn" onclick={pickThumbnail}>{$t('telegram.pick_thumbnail')}</button>
            {/if}
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="tg-caption">{$t('telegram.caption_label')}</label>
          <textarea
            id="tg-caption"
            class="input"
            rows="2"
            bind:value={caption}
            placeholder={$t('telegram.caption_placeholder') as string}
          ></textarea>
        </div>

        <div class="field" role="radiogroup" aria-label={$t('telegram.tier_limit_label') as string}>
          <span class="field-label">{$t('telegram.tier_limit_label')}</span>
          <div class="segmented">
            <button
              type="button"
            class="segmented-btn"
              class:active={tier === "free"}
              onclick={() => { tier = "free"; }}
            >
              {$t('telegram.tier_free')} (2.0 GB)
            </button>
            <button
              type="button"
            class="segmented-btn"
              class:active={tier === "premium"}
              onclick={() => { tier = "premium"; }}
            >
              {$t('telegram.tier_premium')} (4.0 GB)
            </button>
          </div>
        </div>

        {#if chunkAnalysis.requiresSplit}
          <div class="notice notice-warning">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <span>
              {$t('telegram.split_warning', {
                size: formatBytes(fileSize),
                limit: formatBytes(chunkAnalysis.limitBytes),
                parts: String(chunkAnalysis.partCount),
              })}
            </span>
          </div>
        {/if}

        {#if uploadError}
          <div class="notice notice-danger" role="alert">{uploadError}</div>
        {/if}
      </div>

      <footer class="sheet-foot">
        <button class="btn btn-lg" onclick={onClose} disabled={uploading}>{$t('common.cancel')}</button>
        <button class="btn btn-lg btn-primary" onclick={handleUpload} disabled={uploading}>
          {#if uploading}
            <span class="spinner"></span> {$t('telegram.uploading')}
          {:else if uploadSuccess}
            {$t('telegram.upload_success')}
          {:else}
            {$t('telegram.start_upload')}
          {/if}
        </button>
      </footer>
    </div>
  </div>
{/if}

<style>
  .card {
    display: flex;
    flex-direction: column;
    width: min(520px, 100%);
    max-height: 88vh;
    border-radius: var(--radius-lg);
    background: var(--popup-bg);
    color: var(--text);
    box-shadow: var(--elev-3);
  }

  .segmented {
    align-self: flex-start;
    flex-wrap: wrap;
  }

  .thumb-row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .thumb-path {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--font-mono);
    font-size: var(--text-sm);
  }
</style>
