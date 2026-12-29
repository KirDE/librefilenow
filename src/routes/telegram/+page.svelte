<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { toBody } from "$lib/to-body";
  import PluginGuard from "$components/plugins/PluginGuard.svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { pluginInvoke } from "$lib/plugin-invoke";
  import { listen, type UnlistenFn } from "@tauri-apps/api/event";
  import { open } from "@tauri-apps/plugin-dialog";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import { getSettings } from "$lib/stores/settings-store.svelte";
  import { onBatchFileStatus, type BatchFileStatusPayload } from "$lib/stores/download-listener";
  import TelegramChannelDrawer from "$lib/telegram-components/TelegramChannelDrawer.svelte";
  import TelegramPerfPanel from "$lib/telegram-components/TelegramPerfPanel.svelte";
  import TelegramGlobalSearchModal from "$lib/telegram-components/TelegramGlobalSearchModal.svelte";
  import TelegramTransferPanel from "$lib/telegram-components/TelegramTransferPanel.svelte";
  import TelegramCloneWizard from "$lib/telegram-components/TelegramCloneWizard.svelte";
  import TelegramAccountPanel from "$lib/telegram-components/TelegramAccountPanel.svelte";
  import TelegramSyncIndicator from "$lib/telegram-components/TelegramSyncIndicator.svelte";
  import { telegramCreateFolder, isLibregetFolder, type TelegramGlobalSearchHit } from "$lib/telegram-bridge";
  import { onMount } from "svelte";
  import { t } from "$lib/i18n";

  type PluginStatus =
    | "checking_plugin"
    | "ready"
    | "not-installed"
    | "needs-restart"
    | "incompatible"
    | "load-failed";
  type PluginLoadError = {
    message: string;
    kind: string;
    plugin_abi?: number | null;
    expected_abi?: number | null;
  };
  let pluginStatus = $state<PluginStatus>("checking_plugin");
  let loadError = $state<PluginLoadError | null>(null);

  type TelegramChat = {
    id: number;
    title: string;
    chat_type: string;
  };

  type TelegramMediaItem = {
    message_id: number;
    file_name: string;
    file_size: number;
    media_type: string;
    date: number;
  };

  type QrStartResponse = {
    svg: string;
    expires: number;
  };

  type FileStatus = "waiting" | "downloading" | "done" | "error" | "skipped";

  type View = "checking" | "qr" | "phone" | "code" | "password" | "chats" | "media";

  let view: View = $state("checking");
  let phone = $state("");
  let code = $state("");
  let password = $state("");
  let passwordHint = $state("");
  let sessionPhone = $state("");
  let loading = $state(false);
  let error = $state("");

  let qrSvg = $state("");
  let qrLoading = $state(false);
  let qrError = $state("");
  let qrPollTimer: ReturnType<typeof setInterval> | null = $state(null);
  let qrRefreshTimer: ReturnType<typeof setTimeout> | null = $state(null);

  let chats: TelegramChat[] = $state([]);
  let loadingChats = $state(false);
  let chatsError = $state("");
  let chatSearch = $state("");

  let selectedChat: TelegramChat | null = $state(null);
  let mediaItems: TelegramMediaItem[] = $state([]);
  let loadingMedia = $state(false);
  let mediaError = $state("");
  let mediaFilter = $state("all");
  let loadingMore = $state(false);
  let hasMore = $state(true);
  let mediaSearch = $state("");
  let searchDebounce: ReturnType<typeof setTimeout> | null = null;
  let isSearching = $state(false);
  let searchInputRef: HTMLInputElement | null = $state(null);

  let batchStatus: Map<number, { status: FileStatus; percent: number }> = $state(new Map());
  let activeBatchId: number | null = $state(null);
  let batchDone = $state(0);
  let batchTotal = $state(0);

  let isBatchActive = $derived(activeBatchId !== null);
  let batchPercent = $derived(batchTotal > 0 ? (batchDone / batchTotal) * 100 : 0);

  let downloadingIds: Set<number> = $state(new Set());
  let downloadIdToMessageId: Map<number, number> = $state(new Map());
  let downloadProgress: Map<number, number> = $state(new Map());
  let downloadUnlisteners: UnlistenFn[] = [];

  let chatPhotos: Map<number, string> = $state(new Map());
  let thumbnails: Map<number, string> = $state(new Map());

  let drawerOpen = $state(false);
  let drawerChat: TelegramChat | null = $state(null);
  let perfPanelOpen = $state(false);

  type ChatViewMode = "all" | "drive";
  let chatViewMode = $state<ChatViewMode>("all");
  let createFolderOpen = $state(false);
  let createFolderName = $state("");
  let createFolderBusy = $state(false);
  let createFolderError = $state("");
  let globalSearchOpen = $state(false);

  type TransferRecord = {
    id: number;
    fileName: string;
    sizeBytes?: number;
    percent: number;
    status: "downloading" | "done" | "error";
    error?: string;
    completedAt?: number;
    path?: string;
  };
  const TRANSFER_HISTORY_KEY = "tg-transfer-history";
  let transferHistory = $state<TransferRecord[]>(loadHistoryFromStorage());
  let transferPanelOpen = $state(false);

  function loadHistoryFromStorage(): TransferRecord[] {
    if (typeof localStorage === "undefined") return [];
    try {
      const raw = localStorage.getItem(TRANSFER_HISTORY_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr.slice(0, 50);
    } catch {
      return [];
    }
  }

  function saveHistoryToStorage(list: TransferRecord[]) {
    if (typeof localStorage === "undefined") return;
    try {
      localStorage.setItem(TRANSFER_HISTORY_KEY, JSON.stringify(list.slice(0, 50)));
    } catch {
      /* noop */
    }
  }

  function pushHistory(rec: TransferRecord) {
    transferHistory = [rec, ...transferHistory].slice(0, 50);
    saveHistoryToStorage(transferHistory);
  }

  function clearTransferHistory() {
    transferHistory = [];
    saveHistoryToStorage(transferHistory);
  }

  let activeTransfers = $derived<TransferRecord[]>(
    [...downloadingIds].map((mid) => {
      const item = mediaItems.find((m) => m.message_id === mid);
      return {
        id: mid,
        fileName: item?.file_name ?? `Mensagem ${mid}`,
        sizeBytes: item?.file_size,
        percent: downloadProgress.get(mid) ?? 0,
        status: "downloading" as const,
      };
    })
  );

  let activeTransferCount = $derived(activeTransfers.length);
  let cloneWizardOpen = $state(false);
  let accountPanelOpen = $state(false);

  function onGlobalSearchPick(hit: TelegramGlobalSearchHit) {
    const existing = chats.find((c) => c.id === hit.chat_id);
    if (existing) {
      selectChat(existing);
    } else {
      selectChat({
        id: hit.chat_id,
        title: hit.chat_title,
        chat_type: hit.chat_type,
      } as TelegramChat);
    }
  }

  function openDrawer(chat: TelegramChat, e: Event) {
    e.stopPropagation();
    drawerChat = chat;
    drawerOpen = true;
    if (chat && !chatPhotos.has(chat.id)) {
      getChatPhoto(chat.id, chat.chat_type);
    }
  }

  function onChatRemoved(removedId: number) {
    chats = chats.filter((c) => c.id !== removedId);
    if (selectedChat?.id === removedId) {
      backToChats();
    }
  }

  let thumbGeneration = 0;
  let thumbActive = 0;
  const THUMB_MAX_CONCURRENT = 5;
  const thumbQueue: (() => void)[] = [];

  let filteredChats = $derived(
    (() => {
      let base = chats;
      if (chatViewMode === "drive") {
        base = base.filter((c) => isLibregetFolder(c as any));
      }
      const q = chatSearch.trim().toLowerCase();
      if (q) base = base.filter((c) => c.title.toLowerCase().includes(q));
      return base;
    })()
  );

  async function commitCreateFolder() {
    const name = createFolderName.trim();
    if (!name || createFolderBusy) return;
    createFolderBusy = true;
    createFolderError = "";
    try {
      const folder = await telegramCreateFolder(name);
      chats = [folder as any, ...chats];
      chatViewMode = "drive";
      createFolderOpen = false;
      createFolderName = "";
    } catch (e: any) {
      createFolderError = typeof e === "string" ? e : (e?.message ?? $t("telegram.nav.error_create_folder"));
    } finally {
      createFolderBusy = false;
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key === "f" && view === "media" && searchInputRef) {
      e.preventDefault();
      searchInputRef.focus();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === "k") {
      e.preventDefault();
      globalSearchOpen = true;
    }
  }

  async function checkPluginStatus() {
    try {
      const plugins = await invoke<{
        id: string;
        enabled: boolean;
        loaded: boolean;
        load_error?: PluginLoadError | null;
      }[]>("list_plugins");
      const plugin = plugins.find((p) => p.id === "telegram");
      if (!plugin || !plugin.enabled) {
        pluginStatus = "not-installed";
        return;
      }
      if (!plugin.loaded) {
        if (plugin.load_error) {
          loadError = plugin.load_error;
          pluginStatus =
            plugin.load_error.kind === "abi_mismatch" ||
            plugin.load_error.kind === "missing_abi_symbol"
              ? "incompatible"
              : "load-failed";
        } else {
          pluginStatus = "needs-restart";
        }
        return;
      }
      loadError = null;
      pluginStatus = "ready";
    } catch {
      pluginStatus = "ready";
    }
  }

  onMount(() => {
    let pluginsUnlisten: UnlistenFn | null = null;
    let destroyed = false;

    checkPluginStatus();
    listen("plugins-changed", () => {
      checkPluginStatus();
    }).then((unlisten) => {
      if (destroyed) {
        unlisten();
      } else {
        pluginsUnlisten = unlisten;
      }
    });

    const handleSyncRefresh = () => {
      if (view === "chats" && !loadingChats) {
        loadChats();
      }
    };
    window.addEventListener("telegram:chats:refresh", handleSyncRefresh);

    return () => {
      destroyed = true;
      pluginsUnlisten?.();
      pluginsUnlisten = null;
      window.removeEventListener("telegram:chats:refresh", handleSyncRefresh);
    };
  });

  $effect(() => {
    if (pluginStatus !== "ready") return;

    checkSession();
    initDownloadListeners();

    onBatchFileStatus(handleBatchFileStatus);
    document.addEventListener("keydown", handleKeydown);

    return () => {
      stopQrPolling();
      onBatchFileStatus(null);
      resetThumbnails();
      document.removeEventListener("keydown", handleKeydown);
      if (searchDebounce) clearTimeout(searchDebounce);
      pluginInvoke("telegram", "telegram_clear_thumbnail_cache").catch(() => {});
      for (const unlisten of downloadUnlisteners) unlisten();
      downloadUnlisteners = [];
    };
  });

  async function initDownloadListeners() {
    type GenericProgress = { id: number; title: string; platform: string; percent: number };
    type GenericComplete = {
      id: number; title: string; platform: string; success: boolean;
      error: string | null; file_path: string | null;
      file_size_bytes: number | null; file_count: number | null;
    };

    const unlistenProgress = await listen<GenericProgress>("generic-download-progress", (event) => {
      const d = event.payload;
      if (d.platform !== "telegram") return;
      const msgId = downloadIdToMessageId.get(d.id);
      if (msgId === undefined) return;
      downloadProgress.set(msgId, d.percent);
      downloadProgress = new Map(downloadProgress);
    });

    const unlistenComplete = await listen<GenericComplete>("generic-download-complete", (event) => {
      const d = event.payload;
      if (d.platform !== "telegram") return;
      const msgId = downloadIdToMessageId.get(d.id);
      if (msgId === undefined) return;

      downloadingIds = new Set([...downloadingIds].filter((id) => id !== msgId));
      downloadIdToMessageId.delete(d.id);
      downloadIdToMessageId = new Map(downloadIdToMessageId);
      downloadProgress.delete(msgId);
      downloadProgress = new Map(downloadProgress);

      pushHistory({
        id: msgId,
        fileName: d.title,
        sizeBytes: d.file_size_bytes ?? undefined,
        percent: 100,
        status: d.success ? "done" : "error",
        error: d.error ?? undefined,
        completedAt: Date.now(),
        path: d.file_path ?? undefined,
      });

      if (d.success) {
        showToast("success", $t("toast.download_complete", { name: d.title }));
      } else {
        showToast("error", d.error ?? $t("common.error"));
      }
    });

    downloadUnlisteners = [unlistenProgress, unlistenComplete];
  }

  function handleBatchFileStatus(payload: BatchFileStatusPayload) {
    if (payload.batch_id !== activeBatchId) return;

    batchStatus.set(payload.message_id, {
      status: payload.status,
      percent: payload.percent,
    });
    batchStatus = new Map(batchStatus);

    let done = 0;
    for (const [, entry] of batchStatus) {
      if (entry.status === "done" || entry.status === "error" || entry.status === "skipped") {
        done++;
      }
    }
    batchDone = done;

    if (done >= batchTotal && batchTotal > 0) {
      activeBatchId = null;
    }
  }

  function stopQrPolling() {
    if (qrPollTimer) {
      clearInterval(qrPollTimer);
      qrPollTimer = null;
    }
    if (qrRefreshTimer) {
      clearTimeout(qrRefreshTimer);
      qrRefreshTimer = null;
    }
  }

  async function checkSession() {
    view = "checking";
    try {
      const result = await pluginInvoke<string>("telegram", "telegram_check_session");
      sessionPhone = result;
      view = "chats";
      loadChats();
    } catch {
      view = "qr";
      startQrLogin();
    }
  }

  async function startQrLogin() {
    qrLoading = true;
    qrError = "";
    qrSvg = "";
    stopQrPolling();

    try {
      const result = await pluginInvoke<QrStartResponse>("telegram", "telegram_qr_start");
      qrSvg = result.svg;
      qrLoading = false;

      const now = Math.floor(Date.now() / 1000);
      const expiresIn = Math.max((result.expires - now) * 1000 - 2000, 5000);
      qrRefreshTimer = setTimeout(() => {
        if (view === "qr") startQrLogin();
      }, expiresIn);

      qrPollTimer = setInterval(pollQrLogin, 1500);
    } catch (e: any) {
      qrLoading = false;
      const msg = typeof e === "string" ? e : e.message ?? "";
      if (msg.includes("already_authenticated")) {
        checkSession();
      } else {
        qrError = msg || $t("telegram.qr_error");
      }
    }
  }

  async function pollQrLogin() {
    try {
      const status = await pluginInvoke<string>("telegram", "telegram_qr_poll");
      if (status === "waiting") return;

      stopQrPolling();

      if (status === "password_required" || status.startsWith("password_required:")) {
        passwordHint = status.startsWith("password_required:")
          ? status.slice("password_required:".length)
          : "";
        view = "password";
      } else if (status.startsWith("success:")) {
        sessionPhone = status.slice("success:".length);
        view = "chats";
        loadChats();
      }
    } catch {
    }
  }

  function switchToPhone() {
    stopQrPolling();
    view = "phone";
  }

  function switchToQr() {
    error = "";
    view = "qr";
    startQrLogin();
  }

  async function handleSendCode() {
    error = "";
    loading = true;
    try {
      await pluginInvoke("telegram", "telegram_send_code", { phone: phone.trim() });
      view = "code";
    } catch (e: any) {
      error = typeof e === "string" ? e : e.message ?? $t("telegram.unknown_error");
    } finally {
      loading = false;
    }
  }

  async function handleVerifyCode() {
    error = "";
    loading = true;
    try {
      const result = await pluginInvoke<string>("telegram", "telegram_verify_code", { code: code.trim() });
      sessionPhone = result;
      view = "chats";
      loadChats();
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? "";
      if (msg === "invalid_code") {
        error = $t("telegram.invalid_code");
      } else if (msg.startsWith("password_required:")) {
        passwordHint = msg.slice("password_required:".length);
        view = "password";
      } else {
        error = msg || $t("telegram.unknown_error");
      }
    } finally {
      loading = false;
    }
  }

  async function handleVerifyPassword() {
    error = "";
    loading = true;
    try {
      const result = await pluginInvoke<string>("telegram", "telegram_verify_2fa", { password });
      sessionPhone = result;
      view = "chats";
      loadChats();
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? "";
      if (msg === "invalid_password") {
        error = $t("telegram.invalid_password");
      } else {
        error = msg || $t("telegram.unknown_error");
      }
    } finally {
      loading = false;
    }
  }

  async function handleLogout() {
    stopQrPolling();
    try {
      await pluginInvoke("telegram", "telegram_logout");
    } catch {}
    sessionPhone = "";
    chats = [];
    mediaItems = [];
    selectedChat = null;
    chatPhotos = new Map();
    phone = "";
    code = "";
    password = "";
    error = "";
    view = "qr";
    startQrLogin();
  }

  async function loadChats() {
    loadingChats = true;
    chatsError = "";
    try {
      chats = await pluginInvoke<TelegramChat[]>("telegram", "telegram_list_chats");
    } catch (e: any) {
      chatsError = typeof e === "string" ? e : e.message ?? $t("telegram.chats_error");
    } finally {
      loadingChats = false;
    }
  }

  async function selectChat(chat: TelegramChat) {
    selectedChat = chat;
    mediaFilter = "all";
    mediaSearch = "";
    view = "media";
    batchStatus = new Map();
    activeBatchId = null;
    batchDone = 0;
    batchTotal = 0;
    downloadingIds = new Set();
    resetThumbnails();
    hasMore = true;
    loadMedia();
  }

  function backToChats() {
    selectedChat = null;
    mediaItems = [];
    mediaError = "";
    batchStatus = new Map();
    activeBatchId = null;
    batchDone = 0;
    batchTotal = 0;
    downloadingIds = new Set();
    resetThumbnails();
    view = "chats";
  }

  async function loadMedia() {
    if (!selectedChat) return;
    loadingMedia = true;
    mediaError = "";
    try {
      const items: TelegramMediaItem[] = await pluginInvoke<TelegramMediaItem[]>("telegram", "telegram_list_media", {
        chatId: selectedChat.id,
        chatType: selectedChat.chat_type,
        mediaType: mediaFilter === "all" ? null : mediaFilter,
        offset: 0,
        limit: 100,
      });
      mediaItems = items;
      hasMore = items.length >= 100;
    } catch (e: any) {
      mediaError = typeof e === "string" ? e : e.message ?? $t("telegram.media_error");
    } finally {
      loadingMedia = false;
    }
  }

  async function loadMoreMedia() {
    if (!selectedChat || loadingMore || !hasMore) return;
    loadingMore = true;
    try {
      const offset = mediaItems.length > 0
        ? Math.min(...mediaItems.map((m) => m.message_id))
        : 0;
      const items: TelegramMediaItem[] = await pluginInvoke<TelegramMediaItem[]>("telegram", "telegram_list_media", {
        chatId: selectedChat.id,
        chatType: selectedChat.chat_type,
        mediaType: mediaFilter === "all" ? null : mediaFilter,
        offset,
        limit: 100,
      });
      if (items.length > 0) {
        const existingIds = new Set(mediaItems.map((m) => m.message_id));
        const newItems = items.filter((item) => !existingIds.has(item.message_id));
        mediaItems = [...mediaItems, ...newItems];
      }
      hasMore = items.length >= 100;
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    } finally {
      loadingMore = false;
    }
  }

  async function searchMedia() {
    if (!selectedChat) return;
    const query = mediaSearch.trim();
    if (!query) {
      loadMedia();
      return;
    }
    isSearching = true;
    loadingMedia = true;
    mediaError = "";
    hasMore = false;
    try {
      const items: TelegramMediaItem[] = await pluginInvoke<TelegramMediaItem[]>("telegram", "telegram_search_media", {
        chatId: selectedChat.id,
        chatType: selectedChat.chat_type,
        query,
        mediaType: mediaFilter === "all" ? null : mediaFilter,
        limit: 100,
      });
      mediaItems = items;
    } catch (e: any) {
      mediaError = typeof e === "string" ? e : e.message ?? $t("telegram.media_error");
    } finally {
      loadingMedia = false;
      isSearching = false;
    }
  }

  function handleSearchInput() {
    if (searchDebounce) clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      if (mediaSearch.trim()) {
        searchMedia();
      } else {
        hasMore = true;
        loadMedia();
      }
    }, 400);
  }

  function changeFilter(filter: string) {
    mediaFilter = filter;
    batchStatus = new Map();
    activeBatchId = null;
    batchDone = 0;
    batchTotal = 0;
    hasMore = true;
    if (mediaSearch.trim()) {
      searchMedia();
    } else {
      loadMedia();
    }
  }

  function formatSize(bytes: number): string {
    if (bytes === 0) return "\u2014";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  function formatDate(ts: number): string {
    return new Date(ts * 1000).toLocaleDateString();
  }

  function chatTypeLabel(type: string): string {
    const key = `telegram.chat_type_${type}` as const;
    return $t(key);
  }

  async function resolveOutputDir(): Promise<string | null> {
    const appSettings = getSettings();
    if (appSettings?.download.always_ask_path) {
      return (await open({ directory: true, title: $t("telegram.choose_folder") })) as string | null;
    }
    const defaultDir = appSettings?.download.default_output_dir ?? null;
    if (defaultDir) return defaultDir;
    return (await open({ directory: true, title: $t("telegram.choose_folder") })) as string | null;
  }

  async function downloadItem(item: TelegramMediaItem) {
    if (!selectedChat) return;
    if (downloadingIds.has(item.message_id)) return;

    const outputDir = await resolveOutputDir();
    if (!outputDir) return;

    downloadingIds = new Set([...downloadingIds, item.message_id]);

    try {
      const result = await pluginInvoke<{ id: number; file_name: string }>("telegram", "telegram_download_media", {
        chatId: selectedChat.id,
        chatType: selectedChat.chat_type,
        chatTitle: selectedChat.title,
        messageId: item.message_id,
        fileName: item.file_name,
        outputDir,
      });
      downloadIdToMessageId.set(result.id, item.message_id);
      downloadIdToMessageId = new Map(downloadIdToMessageId);
      showToast("info", $t("toast.download_started", { name: item.file_name }));
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
      downloadingIds = new Set([...downloadingIds].filter((id) => id !== item.message_id));
    }
  }

  async function downloadAll() {
    if (!selectedChat || isBatchActive || mediaItems.length === 0) return;

    const outputDir = await resolveOutputDir();
    if (!outputDir) return;

    const items = mediaItems.map((m) => ({
      message_id: m.message_id,
      file_name: m.file_name,
      file_size: m.file_size,
    }));

    batchTotal = items.length;
    batchDone = 0;
    batchStatus = new Map(
      items.map((item) => [item.message_id, { status: "waiting" as FileStatus, percent: 0 }])
    );

    try {
      const batchId = await pluginInvoke<number>("telegram", "telegram_download_batch", {
        chatId: selectedChat.id,
        chatType: selectedChat.chat_type,
        chatTitle: selectedChat.title,
        items,
        outputDir,
      });
      activeBatchId = batchId;
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
      batchStatus = new Map();
      batchTotal = 0;
    }
  }

  async function cancelBatch() {
    if (!activeBatchId) return;
    try {
      await pluginInvoke("telegram", "telegram_cancel_batch", { batchId: activeBatchId });
      showToast("info", $t("telegram.batch_cancelled"));
    } catch {}
    activeBatchId = null;
  }

  function getItemStatus(messageId: number): FileStatus | null {
    return batchStatus.get(messageId)?.status ?? null;
  }

  function getItemPercent(messageId: number): number {
    return batchStatus.get(messageId)?.percent ?? 0;
  }

  function thumbAcquire(): Promise<void> {
    if (thumbActive < THUMB_MAX_CONCURRENT) {
      thumbActive++;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      thumbQueue.push(() => {
        thumbActive++;
        resolve();
      });
    });
  }

  function thumbRelease() {
    thumbActive--;
    if (thumbQueue.length > 0) {
      thumbQueue.shift()!();
    }
  }

  let pendingThumbs: Array<[number, string]> = [];
  let pendingThumbFlushScheduled = false;

  function flushPendingThumbs() {
    pendingThumbFlushScheduled = false;
    if (pendingThumbs.length === 0) return;
    const next = new Map(thumbnails);
    for (const [id, t] of pendingThumbs) {
      next.set(id, t);
    }
    pendingThumbs = [];
    thumbnails = next;
  }

  function scheduleThumbFlush() {
    if (pendingThumbFlushScheduled) return;
    pendingThumbFlushScheduled = true;
    requestAnimationFrame(flushPendingThumbs);
  }

  async function getThumbnail(chatId: number, chatType: string, messageId: number): Promise<string | null> {
    if (thumbnails.has(messageId)) return thumbnails.get(messageId)!;

    const gen = thumbGeneration;
    await thumbAcquire();
    try {
      if (gen !== thumbGeneration) return null;
      if (thumbnails.has(messageId)) return thumbnails.get(messageId)!;

      const result = await pluginInvoke<string>("telegram", "telegram_get_thumbnail", { chatId, chatType, messageId });
      if (gen !== thumbGeneration) return null;

      pendingThumbs.push([messageId, result]);
      scheduleThumbFlush();
      return result;
    } catch {
      return null;
    } finally {
      thumbRelease();
    }
  }

  function resetThumbnails() {
    thumbnails = new Map();
    thumbGeneration++;
    thumbQueue.length = 0;
  }

  const CHAT_PHOTO_MAX_CONCURRENT = 4;
  let chatPhotoActive = 0;
  const chatPhotoQueue: (() => void)[] = [];
  let pendingPhotos: Array<[number, string]> = [];
  let pendingPhotoFlushScheduled = false;

  function chatPhotoAcquire(): Promise<void> {
    if (chatPhotoActive < CHAT_PHOTO_MAX_CONCURRENT) {
      chatPhotoActive++;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      chatPhotoQueue.push(() => {
        chatPhotoActive++;
        resolve();
      });
    });
  }

  function chatPhotoRelease() {
    chatPhotoActive--;
    if (chatPhotoQueue.length > 0) {
      chatPhotoQueue.shift()!();
    }
  }

  function flushPendingPhotos() {
    pendingPhotoFlushScheduled = false;
    if (pendingPhotos.length === 0) return;
    const next = new Map(chatPhotos);
    for (const [id, photo] of pendingPhotos) {
      next.set(id, photo);
    }
    pendingPhotos = [];
    chatPhotos = next;
  }

  function schedulePhotoFlush() {
    if (pendingPhotoFlushScheduled) return;
    pendingPhotoFlushScheduled = true;
    requestAnimationFrame(flushPendingPhotos);
  }

  async function getChatPhoto(chatId: number, chatType: string) {
    if (chatPhotos.has(chatId)) return;
    await chatPhotoAcquire();
    try {
      if (chatPhotos.has(chatId)) return;
      const result = await pluginInvoke<string>("telegram", "telegram_get_chat_photo", { chatId, chatType });
      pendingPhotos.push([chatId, result]);
      schedulePhotoFlush();
    } catch {
    } finally {
      chatPhotoRelease();
    }
  }

  function observeChatPhoto(node: HTMLElement, params: { chatId: number; chatType: string }) {
    if (chatPhotos.has(params.chatId)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          observer.disconnect();
          getChatPhoto(params.chatId, params.chatType);
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(node);

    return {
      destroy() {
        observer.disconnect();
      },
    };
  }

  function observeThumbnail(node: HTMLElement, params: { messageId: number; mediaType: string }) {
    if (!selectedChat) return;
    if (params.mediaType !== "photo" && params.mediaType !== "video") return;
    if (thumbnails.has(params.messageId)) return;

    const chatId = selectedChat.id;
    const chatType = selectedChat.chat_type;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          observer.disconnect();
          getThumbnail(chatId, chatType, params.messageId);
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(node);

    return {
      destroy() {
        observer.disconnect();
      },
    };
  }

  const FILTERS = ["all", "photo", "video", "document", "audio"];
  const MEDIA_ICON: Record<string, "image" | "video" | "audio"> = { photo: "image", video: "video", audio: "audio" };
  const STATUS_LABEL: Record<string, string> = {
    waiting: "telegram.status_waiting",
    done: "telegram.downloaded",
    skipped: "telegram.status_skipped",
    error: "telegram.status_error",
  };
</script>

{#if pluginStatus !== "ready"}
  <PluginGuard status={pluginStatus === "checking_plugin" ? "checking" : pluginStatus} detail={loadError?.message} />
{:else}
{#if view === "checking"}
  <div class="telegram state">
    <span class="spinner"></span>
    <p>{$t("telegram.checking_session")}</p>
  </div>
{:else if view === "qr"}
  <div class="telegram login">
    <div class="words">
      <h1>{$t("telegram.qr_title")}</h1>
      <p>{$t("telegram.qr_instruction")}</p>
      <p>{$t("hints.telegram")}</p>
      <button type="button" class="btn btn-lg" onclick={switchToPhone}>{$t("telegram.use_phone")}</button>
    </div>
    <div class="qr" class:ready={qrSvg && !qrLoading && !qrError}>
      {#if qrLoading}
        <span class="spinner"></span>
        <p>{$t("telegram.qr_loading")}</p>
      {:else if qrError}
        <p class="error">{qrError}</p>
        <button type="button" class="btn" onclick={startQrLogin}>{$t("common.retry")}</button>
      {:else if qrSvg}
        {@html qrSvg}
      {/if}
    </div>
  </div>
{:else if view === "phone" || view === "code" || view === "password"}
  <div class="telegram login">
    <div class="words">
      <h1>{$t(view === "phone" ? "telegram.phone_label" : view === "code" ? "telegram.code_label" : "telegram.password_label")}</h1>
      <form
        onsubmit={(e) => {
          e.preventDefault();
          if (view === "phone") handleSendCode();
          else if (view === "code") handleVerifyCode();
          else handleVerifyPassword();
        }}
      >
        {#if view === "phone"}
          <input type="tel" class="input input-lg" aria-label={$t("telegram.phone_label")} placeholder={$t("telegram.phone_placeholder")} bind:value={phone} disabled={loading} required />
          <p>{$t("telegram.phone_hint")}</p>
        {:else if view === "code"}
          <input type="text" inputmode="numeric" autocomplete="one-time-code" class="input input-lg" aria-label={$t("telegram.code_label")} placeholder={$t("telegram.code_placeholder")} bind:value={code} disabled={loading} required />
          <p>{$t("telegram.code_hint")}</p>
        {:else}
          <input type="password" class="input input-lg" aria-label={$t("telegram.password_label")} placeholder={$t("telegram.password_placeholder")} bind:value={password} disabled={loading} required />
          {#if passwordHint}<p>{$t("telegram.password_hint", { hint: passwordHint })}</p>{/if}
        {/if}
        {#if error}<p class="error" role="alert">{error}</p>{/if}
        <div class="row">
          {#if view === "phone"}
            <button type="submit" class="btn btn-lg btn-primary" disabled={loading || !phone.trim()}>{$t(loading ? "telegram.sending_code" : "telegram.send_code")}</button>
            <button type="button" class="btn btn-lg btn-ghost" onclick={switchToQr}>{$t("telegram.back_to_qr")}</button>
          {:else if view === "code"}
            <button type="submit" class="btn btn-lg btn-primary" disabled={loading || !code.trim()}>{$t(loading ? "telegram.verifying" : "telegram.verify")}</button>
          {:else}
            <button type="submit" class="btn btn-lg btn-primary" disabled={loading || !password}>{$t(loading ? "telegram.password_verifying" : "telegram.password_submit")}</button>
          {/if}
        </div>
      </form>
    </div>
  </div>
{:else if view === "chats"}
  <div class="telegram">
    <div class="session">
      <span>{$t("telegram.logged_as", { phone: sessionPhone || "\u2014" })}</span>
      <div class="row">
        <TelegramSyncIndicator />
        <button type="button" class="btn btn-icon" onclick={() => (accountPanelOpen = true)} aria-label={$t("telegram.nav.manage_accounts")} title={$t("telegram.nav.manage_accounts")}>
          <LineIcon name="users" size={18} />
        </button>
        <button type="button" class="btn btn-icon" onclick={() => (cloneWizardOpen = true)} aria-label={$t("telegram.nav.clone_channels")} title={$t("telegram.nav.clone_channels")}>
          <LineIcon name="plus" size={18} />
        </button>
        <button type="button" class="btn btn-icon transfers" onclick={() => (transferPanelOpen = true)} aria-label={$t("telegram.nav.transfers")} title={$t("telegram.nav.transfers")}>
          <LineIcon name="downloads" size={18} />
          {#if activeTransferCount > 0}<span class="badge">{activeTransferCount}</span>{/if}
        </button>
        <button type="button" class="btn btn-icon" onclick={() => (globalSearchOpen = true)} aria-label={$t("telegram.nav.global_search")} title={$t("telegram.nav.global_search")}>
          <LineIcon name="search" size={18} />
        </button>
        <button type="button" class="btn btn-icon" onclick={() => (perfPanelOpen = true)} aria-label={$t("telegram.nav.perf_settings")} title={$t("telegram.nav.perf_settings")}>
          <LineIcon name="settings" size={18} />
        </button>
        <button type="button" class="btn btn-icon" onclick={loadChats} aria-label={$t("telegram.nav.refresh_chats")} title={$t("telegram.nav.refresh_chats")} disabled={loadingChats}>
          <LineIcon name="retry" size={18} />
        </button>
        <button type="button" class="btn" onclick={handleLogout}>{$t("telegram.logout")}</button>
      </div>
    </div>

    <h1>{$t("telegram.chats_title")}</h1>

    {#if loadingChats}
      <div class="state"><span class="spinner"></span><p>{$t("telegram.loading_chats")}</p></div>
    {:else if chatsError}
      <div class="state">
        <p class="error" role="alert">{chatsError}</p>
        <button type="button" class="btn" onclick={loadChats}>{$t("common.retry")}</button>
      </div>
    {:else if chats.length === 0}
      <p class="empty">{$t("telegram.no_chats")}</p>
    {:else}
      <div class="tools">
        <div class="segmented" role="group">
          <button type="button" class="segmented-btn" class:active={chatViewMode === "all"} aria-pressed={chatViewMode === "all"} onclick={() => (chatViewMode = "all")}>
            {$t("telegram.nav.tab_all")}
          </button>
          <button type="button" class="segmented-btn" class:active={chatViewMode === "drive"} aria-pressed={chatViewMode === "drive"} onclick={() => (chatViewMode = "drive")}>
            {$t("telegram.nav.tab_drive")}
          </button>
        </div>
        <input
          type="search"
          class="input input-search"
          placeholder={chatViewMode === "drive" ? $t("telegram.nav.search_folders_placeholder") : $t("telegram.nav.search_chats_placeholder")}
          aria-label={chatViewMode === "drive" ? $t("telegram.nav.search_folders_placeholder") : $t("telegram.nav.search_chats_placeholder")}
          bind:value={chatSearch}
        />
        {#if chatViewMode === "drive"}
          <button type="button" class="btn" onclick={() => (createFolderOpen = true)}>{$t("telegram.nav.new_folder")}</button>
        {/if}
      </div>

      <ul>
        {#each filteredChats as chat (chat.id)}
          <li>
            <button type="button" class="chat-item" onclick={() => selectChat(chat)}>
              <span class="face" use:observeChatPhoto={{ chatId: chat.id, chatType: chat.chat_type }}>
                {#if chatPhotos.get(chat.id)}
                  <img src="data:image/jpeg;base64,{chatPhotos.get(chat.id)}" alt="" />
                {:else}
                  {chat.title.charAt(0).toUpperCase()}
                {/if}
              </span>
              <strong>{chat.title}</strong>
              <span class="kind">{chatTypeLabel(chat.chat_type)}</span>
            </button>
            <button
              type="button"
              class="btn btn-icon btn-ghost"
              onclick={(e) => openDrawer(chat, e)}
              aria-label={$t("telegram.nav.manage_chat", { title: chat.title }) as string}
              title={$t("telegram.nav.manage") as string}
            >
              <LineIcon name="more" size={18} />
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
{:else if view === "media" && selectedChat}
  <div class="telegram">
    <button type="button" class="back" onclick={backToChats}>{$t("telegram.back_to_chats")}</button>
    <div class="title">
      <h1>{selectedChat.title}</h1>
      <button type="button" class="btn" onclick={(e) => openDrawer(selectedChat!, e)} aria-label={$t("telegram.nav.manage_channel") as string}>
        {$t("telegram.nav.manage")}
      </button>
    </div>

    <div class="tools">
      <div class="segmented" role="group">
        {#each FILTERS as key (key)}
          <button type="button" class="segmented-btn" class:active={mediaFilter === key} aria-pressed={mediaFilter === key} onclick={() => changeFilter(key)} disabled={isBatchActive}>
            {$t(`telegram.filter_${key}`)}
          </button>
        {/each}
      </div>
      <input
        type="search"
        class="input input-search"
        placeholder={$t("telegram.search_files")}
        aria-label={$t("telegram.search_files")}
        bind:value={mediaSearch}
        bind:this={searchInputRef}
        oninput={handleSearchInput}
        disabled={isBatchActive}
      />
    </div>

    {#if loadingMedia}
      <div class="state"><span class="spinner"></span><p>{$t(isSearching ? "telegram.searching" : "telegram.loading_media")}</p></div>
    {:else if mediaError}
      <div class="state">
        <p class="error" role="alert">{mediaError}</p>
        <button type="button" class="btn" onclick={loadMedia}>{$t("common.retry")}</button>
      </div>
    {:else if mediaItems.length === 0}
      <p class="empty">{$t("telegram.no_media")}</p>
    {:else}
      <div class="total">
        <span>
          {batchTotal > 0
            ? $t("telegram.batch_progress", { done: batchDone, total: batchTotal })
            : $t("telegram.file_count", { count: mediaItems.length })}
        </span>
        {#if isBatchActive}
          <button type="button" class="btn" onclick={cancelBatch}>{$t("telegram.cancel_batch")}</button>
        {:else}
          <button type="button" class="btn btn-primary" onclick={downloadAll}>{$t("telegram.download_all")}</button>
        {/if}
        {#if batchTotal > 0}
          <div class="progress"><div class="progress-fill" style:width="{batchPercent}%"></div></div>
        {/if}
      </div>

      <ul>
        {#each mediaItems as item (item.message_id)}
          {@const itemStatus = getItemStatus(item.message_id)}
          {@const thumb = item.media_type === "photo" || item.media_type === "video" ? thumbnails.get(item.message_id) : undefined}
          <li use:observeThumbnail={{ messageId: item.message_id, mediaType: item.media_type }}>
            <span class="face square">
              {#if thumb}
                <img src="data:image/jpeg;base64,{thumb}" alt="" />
              {:else}
                <LineIcon name={MEDIA_ICON[item.media_type] ?? "document"} size={22} />
              {/if}
            </span>
            <div class="file">
              <strong title={item.file_name}>{item.file_name}</strong>
              <span>{formatSize(item.file_size)}, {formatDate(item.date)}</span>
            </div>
            {#if itemStatus && STATUS_LABEL[itemStatus]}
              <span class="kind" data-state={itemStatus}>{$t(STATUS_LABEL[itemStatus])}</span>
            {:else if itemStatus === "downloading"}
              <span class="percent">{Math.round(getItemPercent(item.message_id))}%</span>
            {:else}
              <button type="button" class="btn" disabled={downloadingIds.has(item.message_id) || isBatchActive} onclick={() => downloadItem(item)}>
                {#if downloadingIds.has(item.message_id)}
                  {@const pct = downloadProgress.get(item.message_id) ?? 0}
                  {pct > 0 ? `${Math.round(pct)}%` : $t("telegram.downloading")}
                {:else}
                  {$t("telegram.download_btn")}
                {/if}
              </button>
            {/if}
          </li>
        {/each}
      </ul>

      {#if hasMore}
        <button type="button" class="btn btn-lg more" onclick={loadMoreMedia} disabled={loadingMore || isBatchActive}>
          {$t(loadingMore ? "telegram.loading_media" : "telegram.load_more")}
        </button>
      {/if}
    {/if}
  </div>
{/if}
{/if}

<TelegramChannelDrawer
  bind:open={drawerOpen}
  chat={drawerChat}
  photo={drawerChat ? chatPhotos.get(drawerChat.id) : undefined}
  onChatRemoved={onChatRemoved}
/>

<TelegramPerfPanel bind:open={perfPanelOpen} />

<TelegramGlobalSearchModal
  bind:open={globalSearchOpen}
  onPickResult={onGlobalSearchPick}
/>

<TelegramTransferPanel
  bind:open={transferPanelOpen}
  active={activeTransfers}
  history={transferHistory}
  onClearHistory={clearTransferHistory}
/>

<TelegramCloneWizard bind:open={cloneWizardOpen} chats={chats} />

<TelegramAccountPanel bind:open={accountPanelOpen} sessionPhone={sessionPhone} />

{#if createFolderOpen}
  <div
    use:toBody
    class="overlay"
    role="presentation"
    onclick={(e) => { if (e.target === e.currentTarget && !createFolderBusy) createFolderOpen = false; }}
    onkeydown={(e) => { if (e.key === "Escape" && !createFolderBusy) createFolderOpen = false; }}
  >
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="new-folder-title">
      <form class="sheet-content" onsubmit={(e) => { e.preventDefault(); commitCreateFolder(); }}>
        <div class="sheet-head"><h2 id="new-folder-title" class="sheet-title">{$t("telegram.nav.new_folder_modal_title")}</h2></div>
        <div class="sheet-body">
          <p>{$t("telegram.nav.new_folder_modal_desc")}</p>
          <!-- svelte-ignore a11y_autofocus -->
          <input type="text" class="input input-lg" placeholder={$t("telegram.nav.folder_name_placeholder")} aria-label={$t("telegram.nav.folder_name_placeholder")} bind:value={createFolderName} disabled={createFolderBusy} autofocus required />
          {#if createFolderError}<p class="error" role="alert">{createFolderError}</p>{/if}
        </div>
        <div class="sheet-foot">
          <button type="button" class="btn btn-lg" onclick={() => (createFolderOpen = false)} disabled={createFolderBusy}>{$t("common.cancel")}</button>
          <button type="submit" class="btn btn-lg btn-primary" disabled={createFolderBusy || !createFolderName.trim()}>{$t(createFolderBusy ? "telegram.nav.creating" : "telegram.nav.create_btn")}</button>
        </div>
      </form>
    </div>
  </div>
{/if}

<style>
  .telegram {
    width: 100%;
    max-width: 1040px;
    padding: var(--space-4) clamp(var(--space-4), 5cqw, 56px) var(--space-8);
    container: telegram / inline-size;
  }

  h1 {
    min-width: 0;
    margin: 0;
    font-size: var(--text-poster-sm);
    line-height: 0.98;
    font-weight: 750;
    letter-spacing: -0.04em;
    overflow-wrap: anywhere;
    text-wrap: balance;
  }

  p {
    max-width: 52ch;
    margin: 0;
    font-size: var(--text-md);
    line-height: 1.5;
    color: var(--text-muted);
  }

  .error {
    color: var(--danger);
  }

  .state {
    display: grid;
    justify-items: start;
    align-content: start;
    gap: var(--space-3);
    padding-block: var(--space-5);
  }

  .login {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 260px;
    align-items: start;
    gap: var(--space-6);
    padding-block-start: var(--space-6);
  }

  .words,
  form:not(.sheet-content) {
    display: grid;
    justify-items: start;
    gap: var(--space-4);
    width: 100%;
  }

  form .input {
    width: min(100%, 360px);
  }

  .qr {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: var(--space-3);
    width: 260px;
    aspect-ratio: 1;
    border: 3px solid var(--text);
    text-align: center;
  }

  /* QR codes need black on white whatever the theme. */
  .qr.ready {
    background: #ffffff;
    border-color: #ffffff;
  }

  .qr :global(> svg) {
    display: block;
    width: 220px;
    height: 220px;
  }

  .row,
  .session,
  .title,
  .tools,
  .total {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .session {
    justify-content: space-between;
    padding-block-end: var(--space-4);
    color: var(--text-muted);
  }

  .row {
    gap: var(--space-1) var(--space-1);
  }

  .transfers {
    position: relative;
  }

  .badge {
    position: absolute;
    inset-block-start: -5px;
    inset-inline-end: -5px;
    min-width: 17px;
    padding-inline: 4px;
    border-radius: 9px;
    background: var(--cta);
    color: var(--on-cta);
    font-size: var(--text-xs);
    line-height: 17px;
    font-weight: 700;
  }

  .back {
    min-height: 28px;
    margin-block-end: var(--space-2);
    padding: 0;
    border: none;
    background: none;
    color: var(--accent-hi);
    font-size: var(--text-md);
    font-weight: 500;
    cursor: pointer;
  }

  .back:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .title {
    justify-content: space-between;
    flex-wrap: nowrap;
  }

  .tools {
    padding-block: var(--space-4) var(--space-3);
  }

  .tools .input {
    flex: 1 1 220px;
    min-width: 0;
  }

  .total {
    justify-content: space-between;
    padding-block-end: var(--space-3);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .total .progress {
    flex-basis: 100%;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    border-top: 3px solid var(--text);
  }

  li {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 60px;
    border-bottom: var(--hairline) solid var(--separator);
  }

  .chat-item {
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    min-height: 60px;
    padding: 0;
    border: none;
    background: none;
    color: var(--text);
    text-align: start;
    cursor: pointer;
  }

  .chat-item:hover strong {
    color: var(--accent-hi);
  }

  .chat-item:focus-visible,
  .back:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 2px;
  }

  .face {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    overflow: hidden;
    border-radius: 50%;
    background: var(--accent-soft);
    color: var(--accent-hi);
    font-family: var(--font-display);
    font-size: var(--text-lg);
    font-weight: 700;
  }

  .face.square {
    border-radius: var(--radius-sm);
  }

  .face img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  strong {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--text-md);
    font-weight: 600;
  }

  .file {
    flex: 1;
    display: grid;
    min-width: 0;
    padding-block: var(--space-2);
  }

  .kind,
  .file span {
    font-size: var(--text-base);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .kind[data-state="done"] {
    color: var(--success);
  }

  .kind[data-state="error"] {
    color: var(--danger);
  }

  .percent {
    font-family: var(--font-display);
    font-size: var(--text-xl);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .empty {
    padding-block: var(--space-5);
  }

  .more {
    margin-block-start: var(--space-4);
  }

  .overlay {
    position: fixed;
    inset: 0;
    z-index: 200;
    display: grid;
    padding: var(--space-4);
    background: var(--dialog-backdrop);
  }

  @container telegram (max-width: 640px) {
    h1 {
      font-size: var(--text-display);
    }
  }

  @media (max-width: 760px) {
    .login {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
