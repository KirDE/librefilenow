<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { open } from "@tauri-apps/plugin-dialog";
  import { goto } from "$app/navigation";
  import { onMount, untrack } from "svelte";
  import BilibiliPreviewExtras from "$components/librebox/BilibiliPreviewExtras.svelte";
  import DownloadModeSelector from "$components/librebox/DownloadModeSelector.svelte";
  import QualityPicker from "$components/librebox/QualityPicker.svelte";
  import FormatSelector from "$components/librebox/FormatSelector.svelte";
  import CookieAccountPicker from "$components/librebox/CookieAccountPicker.svelte";
  import OutputLocationPicker from "$components/librebox/OutputLocationPicker.svelte";
  import LibreboxAdvanced from "$components/librebox/LibreboxAdvanced.svelte";
  import MediaPreview from "$components/librebox/MediaPreview.svelte";
  import SearchResults from "$components/librebox/SearchResults.svelte";
  import P2pSendDialog from "$components/p2p/P2pSendDialog.svelte";
  import P2pReceiveDialog from "$components/p2p/P2pReceiveDialog.svelte";
  import HalftoneField from "$components/home/HalftoneField.svelte";
  import HomeMoreMenu from "$components/home/HomeMoreMenu.svelte";
  import HomePresets from "$components/home/HomePresets.svelte";
  import LatestFiles from "$components/home/LatestFiles.svelte";
  import LinkField from "$components/home/LinkField.svelte";
  import LineIcon from "$components/icons/LineIcon.svelte";
  import HomeInspector from "$components/home/HomeInspector.svelte";
  import VideoOrListChoice from "$components/home/VideoOrListChoice.svelte";
  import { videoOrListLink } from "$lib/home/video-or-list";
  import {
    type LibreState,
    type PlatformInfo,
    type SearchResult,
    type MoreAction,
    showInspectorForState,
    extractUrls,
  } from "$lib/home/librebox-controller";
  import { glyphForPlatform } from "$lib/home/halftone-glyphs";
  import { homeScene } from "$lib/home/scene";
  import { applyRule, savedAccounts, type CookieAccount } from "$lib/home/download-defaults";
  import {
    parsePresets,
    pickPreset,
    PRESETS_KEY,
    rememberUsed,
    removePreset,
    savePreset,
    startingChoice,
    type Choice,
    type PresetState,
  } from "$lib/home/presets";
  import { getDownloads, formatBytes, type DownloadItem } from "$lib/stores/download-store.svelte";
  import { getSettings, updateSettings } from "$lib/stores/settings-store.svelte";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import { onClipboardUrl } from "$lib/stores/clipboard-monitor";
  import { setCompletionAnnouncer } from "$lib/stores/completion-notice";
  import { getMediaPreview, clearMediaPreview } from "$lib/stores/media-preview-store.svelte";
  import { clearPendingExternalPrefill, getPendingExternalPrefill, type ExternalUrlEvent } from "$lib/stores/external-url-store.svelte";
  import { getLibreboxDraftUrl, setLibreboxDraftUrl } from "$lib/stores/librebox-draft-store.svelte";
  import { t } from "$lib/i18n";
  import { translateBackendError } from "$lib/error-translate";
  import { platformDisplayName } from "$lib/platform-display-names";


  type DownloadStarted = {
    id: number;
    title: string;
  };

  type FormatInfo = {
    format_id: string;
    ext: string;
    resolution: string | null;
    width: number | null;
    height: number | null;
    fps: number | null;
    vcodec: string | null;
    acodec: string | null;
    filesize: number | null;
    tbr: number | null;
    has_video: boolean;
    has_audio: boolean;
    format_note: string | null;
  };

  // Platforms whose content is downloaded via the Courses page (courses
  // plugin + logged-in account), not from a pasted URL.
  const COURSE_PLATFORMS = new Set(["hotmart", "udemy"]);

  let url = $state(getLibreboxDraftUrl());
  let urlInput = $state<HTMLInputElement | null>(null);
  let libreState = $state<LibreState>({ kind: "idle" });
  let debounceTimer = $state<ReturnType<typeof setTimeout> | null>(null);
  let downloadMode = $state<"auto" | "audio" | "mute">("auto");
  let selectedQuality = $state("best");
  let selectedOutputDir = $state("");
  let clipStart = $state("");
  let clipEnd = $state("");
  let scheduleAt = $state("");
  let scheduleStop = $state("");
  let playlistEntries = $state<{ index: number; title: string; url: string }[]>([]);
  let selectedPlaylistItems = $state<Set<number>>(new Set());
  let playlistLoading = $state(false);
  let listChoice = $state<"video" | "list">("video");
  let videoOrList = $derived(videoOrListLink(url.trim()));
  let torrentEntries = $state<{ index: number; path: string; size_bytes: number }[]>([]);
  let selectedTorrentFiles = $state<Set<number>>(new Set());
  let torrentLoading = $state(false);
  let selectedFormatId = $state<string | null>(null);
  let formats = $state<FormatInfo[]>([]);
  let loadingFormats = $state(false);
  let formatError = $state<string | null>(null);
  let formatFetchGeneration = $state(0);
  let referer = $state("");

  // Derived quality data from real yt-dlp format info.
  // These update after the user loads formats via FormatSelector.
  let availableHeights = $derived(
    formats.length > 0
      ? [...new Set(
          formats
            .filter(f => f.has_video && typeof f.height === "number" && f.height > 0)
            .map(f => f.height as number)
        )].sort((a, b) => b - a)
      : null
  );
  let hasAudioOnly = $derived(
    formats.some(f => f.has_audio && !f.has_video)
  );

  let cookieAccounts = $state<CookieAccount[]>([]);
  let selectedCookieSlug = $state<string | null>(null);
  let cookieHint = $state<"stale" | "expired" | null>(null);
  let advancedMode = $state(false);

  let mediaPreview = $derived(getMediaPreview());
  let coursesPluginInstalled = $state<boolean | null>(null);

  onMount(() => {
    invoke<{ id: string; enabled: boolean }[]>("list_plugins")
      .then((plugins) => {
        coursesPluginInstalled = plugins.some((p) => p.id === "courses" && p.enabled);
      })
      .catch(() => {});
  });
  let pendingExternalPrefill = $derived(getPendingExternalPrefill());
  let previewImageLoading = $state(true);
  let showP2pSendDialog = $state(false);
  let p2pReceiveCode = $state<string | null>(null);
  let p2pReceiveUrl = $state("");
  let externalNotice = $state<ExternalUrlEvent | null>(null);
  let lastExternalPrefillId = $state<number | null>(null);
  let pendingAutoDownload = $state(false);

  onMount(() => {
    onClipboardUrl((detectedUrl) => {
      if (libreState.kind === "preparing") return;
      url = detectedUrl;
      const settings = getSettings();
      const autoDownload = !!(settings?.download.auto_download_on_paste && settings?.download.clipboard_detection);
      pendingAutoDownload = autoDownload;
      handleInput();
      showToast("info", $t(autoDownload ? "toast.auto_download_started" : "toast.clipboard_url_detected"));
    });
    if (url.trim()) {
      queueMicrotask(() => handleInput());
    }
    setCompletionAnnouncer((name) => {
      if (isOpen || libreState.kind !== "idle") return false;
      finishedName = name;
      if (finishedNameTimer) clearTimeout(finishedNameTimer);
      finishedNameTimer = setTimeout(() => {
        finishedName = null;
      }, FINISHED_NOTICE_MS);
      return true;
    });
    return () => {
      onClipboardUrl(null);
      setCompletionAnnouncer(null);
    };
  });

  $effect(() => {
    setLibreboxDraftUrl(url);
  });

  const AUTO_DOWNLOAD_DELAY_MS = 2000;

  $effect(() => {
    if (!pendingAutoDownload) return;
    if (libreState.kind === "detected") {
      const info = libreState.info;
      if (COURSE_PLATFORMS.has(info.platform) || info.platform === "p2p") {
        pendingAutoDownload = false;
        return;
      }
      pendingAutoDownload = false;
      const snapshotUrl = url;
      setTimeout(() => {
        if (url === snapshotUrl && libreState.kind === "detected") {
          handleAction();
        }
      }, AUTO_DOWNLOAD_DELAY_MS);
    } else if (
      libreState.kind === "unsupported" ||
      libreState.kind === "error" ||
      libreState.kind === "batch" ||
      libreState.kind === "search-results" ||
      libreState.kind === "search-empty" ||
      libreState.kind === "idle"
    ) {
      pendingAutoDownload = false;
    }
  });

  let downloads = $derived(getDownloads());
  let addedNoticeActive = $state(false);
  let addedNoticeTimer: ReturnType<typeof setTimeout> | null = null;

  // At rest, the line under the field says what has just finished.
  const FINISHED_NOTICE_MS = 6000;
  let finishedName = $state<string | null>(null);
  let finishedNameTimer: ReturnType<typeof setTimeout> | null = null;

  // A finished file is printed in full for a moment, then the page rests again.
  const FINISHED_MS = 1700;
  let justFinished = $state<string | null>(null);
  let finishedCount = $state(0);
  let finishedTimer: ReturnType<typeof setTimeout> | null = null;
  // Only a download seen running counts: the queue also reports old finished ones.
  const unfinished = new Set<number>();

  $effect(() => {
    let finished: DownloadItem | null = null;
    for (const item of downloads.values()) {
      if (item.status !== "complete") unfinished.add(item.id);
      else if (unfinished.delete(item.id)) finished = item;
    }
    if (!finished) return;
    justFinished = platformOf(finished);
    finishedCount = untrack(() => finishedCount) + 1;
    if (finishedTimer) clearTimeout(finishedTimer);
    finishedTimer = setTimeout(() => {
      justFinished = null;
    }, FINISHED_MS);
  });

  function platformOf(item: DownloadItem): string {
    return item.kind === "generic" ? item.platform : "generic";
  }

  let presets = $state<PresetState>(parsePresets(localStorage.getItem(PRESETS_KEY)));
  let choice = $derived<Choice>({ mode: downloadMode, quality: selectedQuality });

  function storePresets(next: PresetState) {
    presets = next;
    try {
      localStorage.setItem(PRESETS_KEY, JSON.stringify(next));
    } catch {}
  }

  function settingsQuality(): string {
    return getSettings()?.download.video_quality || "best";
  }

  function applyStartingChoice() {
    const next = startingChoice(presets, settingsQuality(), getSettings()?.last_download_options?.mode);
    downloadMode = next.mode;
    selectedQuality = next.quality;
  }

  function choosePreset(next: Choice) {
    downloadMode = next.mode;
    selectedQuality = next.quality;
    selectedFormatId = null;
    storePresets(pickPreset(presets, next, settingsQuality()));
  }

  $effect(() => {
    if (getSettings() && untrack(() => url.trim() === "")) untrack(applyStartingChoice);
  });

  // The page opens when there is something to decide, and closes again after.
  let isOpen = $derived(
    advancedMode || showInspectorForState(libreState) || libreState.kind === "batch" || libreState.kind === "search-results",
  );
  let slot = $state<HTMLElement | null>(null);
  let fieldBox = $state<HTMLElement | null>(null);
  let dockHeight = $state(0);
  let scene = $derived(
    homeScene({
      state: libreState,
      items: [...downloads.values()].map((d) => ({
        status: d.status,
        percent: d.percent,
        platform: platformOf(d),
        downloadedBytes: d.kind === "generic" ? d.downloadedBytes : undefined,
        totalBytes: d.kind === "generic" ? d.totalBytes : undefined,
      })),
      justFinished,
      glyphFor: glyphForPlatform,
    }),
  );
  let still = $derived(getSettings()?.accessibility?.reduce_motion ?? false);

  // The field glides from its resting place to the top of the page and back.
  let fieldTop: number | null = null;
  $effect.pre(() => {
    void isOpen;
    fieldTop = fieldBox?.getBoundingClientRect().top ?? null;
  });
  $effect(() => {
    void isOpen;
    const before = fieldTop;
    if (!fieldBox || before === null || still || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const shift = before - fieldBox.getBoundingClientRect().top;
    if (Math.abs(shift) < 8) return;
    fieldBox.animate([{ transform: `translateY(${shift}px)` }, { transform: "none" }], {
      duration: 340,
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    });
  });

  $effect(() => {
    if (mediaPreview) {
      previewImageLoading = true;
    }
  });

  $effect(() => {
    const incoming = pendingExternalPrefill;
    if (!incoming || incoming.id === lastExternalPrefillId) {
      return;
    }

    lastExternalPrefillId = incoming.id;
    clearPendingExternalPrefill(incoming.id);
    // Links the user has just dropped, copied or typed need no explanation.
    externalNotice = ["drop", "clipboard", "palette"].includes(incoming.source) ? null : incoming;

    if (incoming.action !== "prefill") {
      return;
    }

    url = incoming.url;
    if (incoming.urls && incoming.urls.length > 1) {
      handleInput();
      if (debounceTimer) clearTimeout(debounceTimer);
      libreState = { kind: "batch", urls: incoming.urls };
      return;
    }
    if (getSettings()?.download.auto_download_on_paste) {
      pendingAutoDownload = true;
    }
    handleInput();
  });

  let showInspector = $derived(showInspectorForState(libreState));

  function isValidTimeBound(v: string): boolean {
    return /^(\d+:)?\d{1,2}:\d{1,2}(\.\d+)?$|^\d+(\.\d+)?$/.test(v.trim());
  }

  function buildTimeRange(): string | null {
    const s = clipStart.trim();
    const e = clipEnd.trim();
    if (!s && !e) return null;
    if (s && !isValidTimeBound(s)) return null;
    if (e && !isValidTimeBound(e)) return null;
    return `${s || "0"}-${e || "inf"}`;
  }

  function toEpochMs(v: string): number | null {
    if (!v) return null;
    const ms = new Date(v.includes("T") ? v : `${v}T00:00`).getTime();
    if (Number.isNaN(ms)) return null;
    return ms;
  }

  function schedulePart(v: string, part: "date" | "time"): string {
    if (!v) return "";
    const [date, time = ""] = v.split("T");
    return part === "date" ? date : time;
  }

  function withSchedulePart(current: string, part: "date" | "time", value: string): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    let [date, time = ""] = current ? current.split("T") : ["", ""];
    if (part === "date") date = value;
    else time = value;
    if (!date && !time) return "";
    if (!date) {
      const now = new Date();
      date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    }
    if (!time) time = "00:00";
    return `${date}T${time}`;
  }

  function setSchedulePreset(kind: "1h" | "tonight" | "1d") {
    const d = new Date();
    if (kind === "1h") d.setHours(d.getHours() + 1);
    else if (kind === "1d") d.setDate(d.getDate() + 1);
    else {
      d.setHours(22, 0, 0, 0);
      if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
    }
    const pad = (n: number) => String(n).padStart(2, "0");
    scheduleAt = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function handleInput() {
    if (debounceTimer) clearTimeout(debounceTimer);
    if (addedNoticeTimer) {
      clearTimeout(addedNoticeTimer);
      addedNoticeTimer = null;
    }
    addedNoticeActive = false;
    finishedName = null;
    refused = null;
    clearMediaPreview();
    clipStart = "";
    clipEnd = "";
    scheduleAt = "";
    scheduleStop = "";
    cookieHint = null;
    playlistEntries = [];
    selectedPlaylistItems = new Set();
    playlistLoading = false;
    torrentEntries = [];
    selectedTorrentFiles = new Set();
    torrentLoading = false;
    applyStartingChoice();
    selectedFormatId = null;
    formats = [];
    loadingFormats = false;
    formatError = null;
    formatFetchGeneration++;
    referer = "";

    const trimmed = url.trim();
    if (!trimmed) {
      libreState = { kind: "idle" };
      return;
    }

    const urls = extractUrls(trimmed);

    if (urls.length > 1) {
      libreState = { kind: "batch", urls };
      return;
    }

    if (urls.length === 1) {
      const targetUrl = urls[0];
      if (url !== targetUrl) {
        url = targetUrl;
      }
      libreState = { kind: "detecting" };
      if (getSettings()?.download.auto_download_on_paste) {
        pendingAutoDownload = true;
      }
      debounceTimer = setTimeout(() => {
        detectPlatform(targetUrl);
      }, 120);
      return;
    }

    if (trimmed.length >= 2) {
      libreState = { kind: "searching" };
      debounceTimer = setTimeout(() => {
        performSearch(trimmed);
      }, 600);
    } else {
      libreState = { kind: "idle" };
    }
  }

  async function detectPlatform(value: string) {
    try {
      const result = await invoke<PlatformInfo>("detect_platform", { url: value });
      if (url.trim() !== value) return;
      if (result.supported) {
        loadCookieAccounts(value);
        if (result.content_type === "playlist" && !videoOrListLink(value)) {
          loadPlaylistEntries(value);
        }
        if (isTorrentUrl(value)) {
          loadTorrentContents(value);
        }
        const shouldPrefetch =
          !COURSE_PLATFORMS.has(result.platform) &&
          result.platform !== "direct_file" &&
          result.platform !== "p2p" &&
          !isTorrentUrl(value);
        if (shouldPrefetch) {
          invoke("prefetch_media_info", { url: value }).catch(() => {});
          const startedAt = Date.now();
          while (
            url.trim() === value &&
            getMediaPreview()?.url !== value &&
            Date.now() - startedAt < 2200
          ) {
            await new Promise((r) => setTimeout(r, 50));
          }
        }
        if (url.trim() !== value) return;
        libreState = { kind: "detected", info: result };
      } else {
        libreState = { kind: "unsupported" };
      }
    } catch {
      if (url.trim() === value) {
        libreState = { kind: "unsupported" };
      }
    }
  }

  async function loadPlaylistEntries(targetUrl: string) {
    playlistEntries = [];
    selectedPlaylistItems = new Set();
    playlistLoading = true;
    try {
      const entries = await invoke<{ index: number; title: string; url: string }[]>(
        "playlist_entries",
        { url: targetUrl }
      );
      playlistEntries = entries;
      selectedPlaylistItems = new Set(entries.map((e) => e.index));
    } catch {
      playlistEntries = [];
    } finally {
      playlistLoading = false;
    }
  }

  function togglePlaylistItem(idx: number) {
    const next = new Set(selectedPlaylistItems);
    if (next.has(idx)) next.delete(idx);
    else next.add(idx);
    selectedPlaylistItems = next;
  }

  function selectAllPlaylist() {
    selectedPlaylistItems = new Set(playlistEntries.map((e) => e.index));
  }

  function selectNonePlaylist() {
    selectedPlaylistItems = new Set();
  }

  function chooseVideoOrList(next: "video" | "list") {
    listChoice = next;
    if (next === "list" && playlistEntries.length === 0 && !playlistLoading) {
      loadPlaylistEntries(url.trim());
    }
  }

  function wantsList(info: PlatformInfo): boolean {
    return info.content_type === "playlist" && (!videoOrList || listChoice === "list");
  }

  function isTorrentUrl(value: string): boolean {
    const v = value.trim().toLowerCase();
    return v.startsWith("magnet:") || v.endsWith(".torrent");
  }

  async function loadTorrentContents(targetUrl: string) {
    torrentEntries = [];
    selectedTorrentFiles = new Set();
    torrentLoading = true;
    try {
      const entries = await invoke<{ index: number; path: string; size_bytes: number }[]>(
        "torrent_contents",
        { url: targetUrl }
      );
      torrentEntries = entries;
      selectedTorrentFiles = new Set(entries.map((e) => e.index));
    } catch {
      torrentEntries = [];
    } finally {
      torrentLoading = false;
    }
  }

  function toggleTorrentFile(idx: number) {
    const next = new Set(selectedTorrentFiles);
    if (next.has(idx)) next.delete(idx);
    else next.add(idx);
    selectedTorrentFiles = next;
  }

  function selectAllTorrent() {
    selectedTorrentFiles = new Set(torrentEntries.map((e) => e.index));
  }

  function selectNoneTorrent() {
    selectedTorrentFiles = new Set();
  }

  async function loadCookieAccounts(targetUrl: string) {
    try {
      const { domain, accounts } = await savedAccounts(targetUrl);
      cookieAccounts = accounts;
      selectedCookieSlug = accounts[0]?.slug ?? null;
      cookieHint = null;
      if (accounts.length > 0) {
        try {
          const h = await invoke<{ items: { domain: string; slug: string; status: string }[] }>(
            "cookies_health"
          );
          const slug = selectedCookieSlug ?? "_default";
          const item =
            h.items.find((it) => it.domain === domain && it.slug === slug) ??
            h.items.find((it) => it.domain === domain);
          if (item && item.status !== "fresh") {
            cookieHint = item.status === "expired" ? "expired" : "stale";
          }
        } catch {}
      }
    } catch {
      cookieAccounts = [];
      selectedCookieSlug = null;
      cookieHint = null;
    }
  }

  async function performSearch(query: string) {
    try {
      const results = await invoke<SearchResult[]>("search_videos", {
        query,
        platform: "youtube",
        maxResults: 6,
      });
      if (url.trim() !== query) return;
      if (results.length > 0) {
        libreState = { kind: "search-results", results };
      } else {
        libreState = { kind: "search-empty" };
      }
    } catch {
      if (url.trim() === query) {
        libreState = { kind: "search-empty" };
      }
    }
  }

  function selectSearchResult(result: SearchResult) {
    url = result.url;
    libreState = { kind: "detecting" };
    detectPlatform(result.url);
  }

  function getContentTypeLabel(contentType: string | null): string {
    if (!contentType) return $t("librebox.content_type.unknown");
    const key = `librebox.content_type.${contentType}`;
    const result = $t(key);
    if (result === key) return $t("librebox.content_type.unknown");
    return result;
  }


  async function loadFormats() {
    if (loadingFormats) return;
    if (formats.length > 0) {
      formats = [];
      selectedFormatId = null;
      formatError = null;
      return;
    }
    const targetUrl = url.trim();
    if (!targetUrl) {
      formatError = $t("librebox.formats_error");
      return;
    }
    loadingFormats = true;
    formatError = null;
    const gen = ++formatFetchGeneration;
    try {
      const result = await invoke<FormatInfo[]>("get_media_formats", { url: targetUrl });
      if (gen !== formatFetchGeneration) return;
      formats = result;
      if (result.length === 0) {
        formatError = $t("librebox.no_formats");
      }
    } catch (e: any) {
      if (gen !== formatFetchGeneration) return;
      formats = [];
      const msg = typeof e === "string" ? e : e.message ?? "";
      formatError = msg ? translateBackendError(msg, $t) : $t("librebox.formats_error");
    } finally {
      loadingFormats = false;
    }
  }

  function selectFormat(formatId: string) {
    selectedFormatId = formatId;
  }

  function clearFormatSelection() {
    selectedFormatId = null;
  }

  function presetBest() {
    selectedFormatId = null;
    downloadMode = "auto";
    selectedQuality = "best";
  }

  function presetMusic() {
    selectedFormatId = null;
    downloadMode = "audio";
  }

  function persistLastDownloadOptions(used: Choice) {
    storePresets(rememberUsed(presets, used, settingsQuality()));
    const saved = getSettings()?.last_download_options;
    const nextMode = used.mode;
    if (saved?.mode === nextMode) return;
    updateSettings({
      last_download_options: {
        mode: nextMode,
        quality: saved?.quality ?? "best",
      },
    }).catch(() => {});
  }

  async function handleAction() {
    if (libreState.kind !== "detected") return;
    const info = libreState.info;

    if (COURSE_PLATFORMS.has(info.platform)) {
      goto(`/courses/${encodeURIComponent(info.platform)}`);
      return;
    }

    if (info.platform === "p2p") {
      const trimmed = url.trim();
      const code = trimmed.replace(/^p2p:/, "");
      p2pReceiveUrl = trimmed;
      p2pReceiveCode = code;
      return;
    }

    const isPlaylist = wantsList(info) && playlistEntries.length > 0;
    if (isPlaylist && selectedPlaylistItems.size === 0) {
      showToast("error", $t("librebox.playlist_none_selected") as string);
      return;
    }

    const isTorrent = torrentEntries.length > 0;
    if (isTorrent && selectedTorrentFiles.size === 0) {
      showToast("error", $t("librebox.torrent_none_selected") as string);
      return;
    }

    const settings = getSettings();
    const hasExplicitOutputDir = !!selectedOutputDir;
    let outputDir = selectedOutputDir || settings?.download.default_output_dir || "";

    if (
      (!hasExplicitOutputDir &&
        settings?.download.always_ask_path &&
        !settings?.download.auto_download_on_paste) ||
      !outputDir
    ) {
      const selected = await open({
        directory: true,
        title: $t("settings.download.default_output_dir"),
      });
      if (!selected) return;
      outputDir = selected as string;
    }

    const currentUrl = url.trim();
    const platform = info.platform;

    // B40: a regra do usuário decide antes de a gente perguntar de novo. Só
    // preenche o que ele não escolheu explicitamente nesta sessão — uma regra
    // não pode sobrescrever a escolha feita agora, na frente dele.
    const target = await applyRule(currentUrl, platform, { outputDir, quality: selectedQuality });
    if (target.rule) showToast("info", $t("librebox.rule_applied", { name: target.rule }) as string);

    // B39: comparar com o que esta URL era da última vez, antes de sobrescrever.
    // Depois do download é tarde: o arquivo antigo já foi.
    const snapshot = {
      duration_secs: mediaPreview?.duration_seconds ?? null,
      chapters: [],
      sha256: null,
      title: mediaPreview?.title ?? null,
    };
    try {
      const mudou = await invoke<string | null>("check_media_changed", {
        url: currentUrl,
        current: snapshot,
      });
      if (mudou) {
        showToast("info", $t("librebox.media_changed", { summary: mudou }) as string);
      }
    } catch {
      // Aviso é cortesia: se falhar, o download segue como sempre seguiu.
    }
    void invoke("record_media_snapshot", { url: currentUrl, snapshot }).catch(() => {});

    // Typing the next link resets the choice, so keep the one this download uses.
    const used = choice;
    libreState = { kind: "preparing", platform };
    url = "";

    try {
      await invoke<DownloadStarted>("download_from_url", {
        url: currentUrl,
        outputDir: target.outputDir,
        downloadMode: downloadMode === "auto" ? null : downloadMode,
        quality: target.quality,
        formatId: selectedFormatId,
        referer: referer.trim() || null,
        cookieSlug: selectedCookieSlug,
        timeRange: buildTimeRange(),
        playlistItems: isPlaylist ? [...selectedPlaylistItems] : null,
        torrentFiles: isTorrent ? [...selectedTorrentFiles] : null,
        scheduledAt: toEpochMs(scheduleAt),
        stopAt: toEpochMs(scheduleStop),
      });
      persistLastDownloadOptions(used);
      clearMediaPreview();
      libreState = { kind: "idle" };
      addedNoticeActive = true;
      if (addedNoticeTimer) clearTimeout(addedNoticeTimer);
      addedNoticeTimer = setTimeout(() => {
        addedNoticeActive = false;
      }, 3000);
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("librebox.error");
      libreState = {
        kind: "error",
        message: msg,
        originalUrl: currentUrl,
        platform,
      };
    }
  }

  type PreflightReport = {
    total: number;
    ready: number;
    verdict: "go" | "go_with_skips" | "stop";
    problems: { url: string; problem: string | null }[];
  };

  /** Links of the last batch that the backend would not take. They go back to the field. */
  let refused = $state<{ failed: number; total: number; reason: string } | null>(null);

  async function handleBatchDownload() {
    if (libreState.kind !== "batch") return;
    const batchUrls = libreState.urls;

    const settings = getSettings();
    const hasExplicitOutputDir = !!selectedOutputDir;
    let outputDir = selectedOutputDir || settings?.download.default_output_dir || "";

    if (
      (!hasExplicitOutputDir &&
        settings?.download.always_ask_path &&
        !settings?.download.auto_download_on_paste) ||
      !outputDir
    ) {
      const selected = await open({
        directory: true,
        title: $t("settings.download.default_output_dir"),
      });
      if (!selected) return;
      outputDir = selected as string;
    }

    // B34: conferir antes de enfileirar. Sem isto, uma URL sem suporte ou
    // repetida entra na fila e so falha depois, uma por uma — o usuario
    // descobre item a item o que dava para saber de uma vez.
    let paraBaixar = batchUrls;
    try {
      const report = await invoke<PreflightReport>("preflight_batch", {
        urls: batchUrls,
        outputDir,
      });
      if (report.verdict === "stop") {
        showToast("error", $t("librebox.preflight_stop", { total: report.total }) as string);
        return;
      }
      if (report.problems.length > 0) {
        const ruins = new Set(report.problems.map(p => p.url));
        paraBaixar = batchUrls.filter(u => !ruins.has(u));
        showToast("info", $t("librebox.preflight_skips", {
          skipped: report.problems.length,
          total: report.total,
        }) as string);
      }
    } catch {
      // A conferencia e uma cortesia, nao um portao: se ela falhar, o lote
      // segue como seguia antes.
    }

    const used = choice;
    libreState = { kind: "idle" };
    url = "";
    refused = null;

    const results = await Promise.allSettled(
      paraBaixar.map(u => invoke<DownloadStarted>("download_from_url", {
        url: u,
        outputDir,
        downloadMode: downloadMode === "auto" ? null : downloadMode,
        quality: selectedQuality,
        formatId: null,
        referer: null,
        cookieSlug: null,
      }))
    );

    const queued = results.filter(r => r.status === "fulfilled").length;
    if (queued > 0) {
      showToast("info", $t("librebox.batch_queued", { count: queued }));
      persistLastDownloadOptions(used);
    }

    const failed = paraBaixar.filter((_, i) => results[i].status === "rejected");
    if (failed.length === 0) return;
    const error = results.find((r) => r.status === "rejected")?.reason;
    const message = typeof error === "string" ? error : error?.message;
    const notice = { failed: failed.length, total: paraBaixar.length, reason: message ? translateBackendError(message, $t) : "" };
    // Something new may already be in the field; then the links are not put back over it.
    if (url.trim()) {
      showToast("error", $t("librebox.batch_refused", notice) as string);
      return;
    }
    url = failed.join(" ");
    libreState = { kind: "batch", urls: failed };
    refused = notice;
  }

  function handleRetry() {
    if (libreState.kind !== "error") return;
    url = libreState.originalUrl;
    libreState = { kind: "detecting" };
    detectPlatform(url.trim());
  }

  async function handleP2pAccept() {
    const currentUrl = p2pReceiveUrl;
    p2pReceiveCode = null;
    p2pReceiveUrl = "";

    const settings = getSettings();
    const hasExplicitOutputDir = !!selectedOutputDir;
    let outputDir = selectedOutputDir || settings?.download.default_output_dir || "";

    if (
      (!hasExplicitOutputDir &&
        settings?.download.always_ask_path &&
        !settings?.download.auto_download_on_paste) ||
      !outputDir
    ) {
      const selected = await open({
        directory: true,
        title: $t("settings.download.default_output_dir"),
      });
      if (!selected) return;
      outputDir = selected as string;
    }

    libreState = { kind: "preparing", platform: "p2p" };
    url = "";

    try {
      await invoke("download_from_url", {
        url: currentUrl,
        outputDir,
        downloadMode: null,
        quality: "best",
        formatId: null,
        referer: null,
        cookieSlug: null,
      });
      libreState = { kind: "idle" };
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("librebox.error");
      libreState = { kind: "error", message: msg, originalUrl: currentUrl, platform: "p2p" };
    }
  }

  function handleP2pReject() {
    p2pReceiveCode = null;
    p2pReceiveUrl = "";
  }

  async function openTorrentFile() {
    const selected = await open({
      title: "Select .torrent file",
      filters: [{ name: "Torrent", extensions: ["torrent"] }],
      multiple: false,
    });
    if (selected && typeof selected === "string") {
      url = selected;
      handleInput();
    }
  }

  async function openBatchFile() {
    const selected = await open({
      title: $t("librebox.batch_file_title"),
      filters: [{ name: "Text", extensions: ["txt"] }],
      multiple: false,
    });
    if (!selected || typeof selected !== "string") return;
    try {
      const urls = await invoke<string[]>("parse_batch_file", { path: selected });
      if (urls.length === 0) {
        showToast("info", $t("librebox.batch_file_empty"));
        return;
      }
      if (urls.length === 1) {
        url = urls[0];
        handleInput();
        return;
      }
      url = urls.join(" ");
      refused = null;
      libreState = { kind: "batch", urls };
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("librebox.error");
      showToast("error", msg);
    }
  }

  function handleMore(action: MoreAction) {
    if (action === "advanced") advancedMode = true;
    else if (action === "p2p") showP2pSendDialog = true;
    else if (action === "torrent") void openTorrentFile();
    else void openBatchFile();
  }

  function handleSubmit() {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    const trimmed = url.trim();
    if (!trimmed) return;
    if (libreState.kind === "detected") {
      void handleAction();
    } else if (libreState.kind === "batch") {
      void handleBatchDownload();
    } else {
      const urls = extractUrls(trimmed);
      if (urls.length === 1) {
        libreState = { kind: "detecting" };
        detectPlatform(urls[0]);
      } else if (libreState.kind === "searching") {
        // The pending search was cancelled above; Enter means now.
        void performSearch(trimmed);
      }
    }
  }

</script>

<div class="home" data-open={isOpen} data-advanced={advancedMode} style:--dock="{dockHeight}px">
  <HalftoneField {scene} {slot} origin={fieldBox} align={isOpen ? "start" : "end"} {still} />
  <div class="slot" bind:this={slot} aria-hidden="true"></div>

  <div class="scroll">
    {#if advancedMode}
      <div class="panel-column advanced">
        <button type="button" class="btn back" onclick={() => { advancedMode = false; }}>{$t("home.action_simple")}</button>
        <LibreboxAdvanced />
      </div>
    {:else}
      <div class="dock" bind:clientHeight={dockHeight}>
        <h1 class="sr-only">{$t("home.heading")}</h1>
        {#if externalNotice}
          <div class="external" role="status">
            <span class="external-title">{$t("librebox.external_url_ready")}</span>
            <span class="external-url">{externalNotice.url}</span>
            <button type="button" class="btn btn-icon" onclick={() => { externalNotice = null; }} aria-label={$t("common.close")}>
              <LineIcon name="close" size={16} />
            </button>
          </div>
        {/if}

        <div bind:this={fieldBox}>
          <LinkField
            bind:url
            bind:inputEl={urlInput}
            busy={libreState.kind === "detecting" || libreState.kind === "searching" || libreState.kind === "preparing"}
            disabled={libreState.kind === "preparing"}
            compact={isOpen}
            showSubmit={libreState.kind === "detected" || (libreState.kind === "idle" && url.trim().length > 0)}
            onInput={handleInput}
            onSubmit={handleSubmit}
          />
        </div>

        <div class="under">
          <HomePresets
            {presets}
            {choice}
            onPick={choosePreset}
            onSave={(c) => storePresets(pickPreset(savePreset(presets, c), c, settingsQuality()))}
            onRemove={(c) => storePresets(removePreset(presets, c))}
          />
          <HomeMoreMenu onPick={handleMore} />
        </div>

        <p class="status" role="status">
          {#if libreState.kind === "detecting"}
            {$t("librebox.detecting")}
          {:else if libreState.kind === "searching"}
            {$t("librebox.searching")}
          {:else if libreState.kind === "search-empty"}
            <strong>{$t("librebox.search_empty")}</strong>
          {:else if libreState.kind === "unsupported"}
            <strong>{$t("librebox.unsupported")}</strong>
          {:else if libreState.kind === "idle" && finishedName}
            <strong>{$t("toast.generic_download_complete", { name: finishedName })}</strong>
            <button type="button" class="text-link" onclick={() => goto("/downloads")}>{$t("librebox.open_downloads")}</button>
          {:else if libreState.kind === "idle" && addedNoticeActive}
            <strong>{$t("librebox.added_to_downloads")}</strong>
            <button type="button" class="text-link" onclick={() => goto("/downloads")}>{$t("librebox.open_downloads")}</button>
          {/if}
        </p>

        {#if !isOpen}
          <LatestFiles refresh={finishedCount} />
        {/if}
      </div>

      {#if isOpen}
        <div class="panel-column">
          {#if libreState.kind === "batch"}
            <section class="batch">
              {#if refused}
                <div role="alert">
                  <h2>{$t("librebox.batch_refused", refused)}</h2>
                  {#if refused.reason}<p>{refused.reason}</p>{/if}
                </div>
              {:else}
                <h2>{$t("librebox.batch_detected", { count: libreState.urls.length })}</h2>
              {/if}
              <ol class="batch-links">
                {#each libreState.urls as link (link)}
                  <li>{link}</li>
                {/each}
              </ol>
              <button type="button" class="btn btn-primary btn-xl" onclick={handleBatchDownload}>{$t(refused ? "librebox.retry" : "librebox.batch_download_all")}</button>
              <details class="options-panel">
                <summary class="options-toggle">{$t("librebox.options")}</summary>
                <div class="options-content">
                  <DownloadModeSelector bind:downloadMode />
                  {#if downloadMode !== "audio"}
                    <QualityPicker bind:selectedQuality selectedFormatId={null} />
                  {/if}
                  <OutputLocationPicker bind:selectedOutputDir />
                </div>
              </details>
            </section>
          {:else if libreState.kind === "search-results"}
            <SearchResults results={libreState.results} onSelect={selectSearchResult} />
          {/if}

          <HomeInspector open={showInspector} title={$t('home.inspector_title')}>
            {#if libreState.kind === "detected"}
              {#if !mediaPreview}
                <h2 class="platform">{platformDisplayName(libreState.info.platform)}</h2>
              {/if}
              <MediaPreview bind:mediaPreview bind:imageLoading={previewImageLoading} />
              {#if libreState.info.content_type === "playlist" && videoOrList}
                <VideoOrListChoice
                  choice={listChoice}
                  isMix={videoOrList.isMix}
                  onChoose={chooseVideoOrList}
                />
              {/if}
              {#if wantsList(libreState.info)}
                <div class="playlist-picker">
                  <div class="playlist-head">
                    <span class="playlist-count">
                      {$t('librebox.playlist_selected', { selected: selectedPlaylistItems.size, total: playlistEntries.length })}
                    </span>
                    {#if !playlistLoading && playlistEntries.length > 0}
                      <div class="playlist-bulk">
                        <button type="button" class="text-link" onclick={selectAllPlaylist}>{$t('librebox.playlist_all')}</button>
                        <button type="button" class="text-link" onclick={selectNonePlaylist}>{$t('librebox.playlist_none')}</button>
                      </div>
                    {/if}
                  </div>
                  {#if playlistLoading}
                    <div class="playlist-status"><span class="spinner"></span> {$t('librebox.playlist_loading')}</div>
                  {:else if playlistEntries.length === 0}
                    <span class="playlist-status">{$t('librebox.playlist_empty')}</span>
                  {:else}
                    <ul class="playlist-list">
                      {#each playlistEntries as entry (entry.index)}
                        <li>
                          <label class="playlist-item">
                            <input type="checkbox" class="checkbox" checked={selectedPlaylistItems.has(entry.index)} onchange={() => togglePlaylistItem(entry.index)} />
                            <span class="playlist-idx">{entry.index}.</span>
                            <span class="playlist-title">{entry.title}</span>
                          </label>
                        </li>
                      {/each}
                    </ul>
                  {/if}
                </div>
              {/if}
              {#if torrentLoading || torrentEntries.length > 0}
                <div class="playlist-picker">
                  <div class="playlist-head">
                    <span class="playlist-count">
                      {$t('librebox.torrent_selected', { selected: selectedTorrentFiles.size, total: torrentEntries.length })}
                    </span>
                    {#if !torrentLoading && torrentEntries.length > 0}
                      <div class="playlist-bulk">
                        <button type="button" class="text-link" onclick={selectAllTorrent}>{$t('librebox.playlist_all')}</button>
                        <button type="button" class="text-link" onclick={selectNoneTorrent}>{$t('librebox.playlist_none')}</button>
                      </div>
                    {/if}
                  </div>
                  {#if torrentLoading}
                    <div class="playlist-status"><span class="spinner"></span> {$t('librebox.torrent_loading')}</div>
                  {:else}
                    <ul class="playlist-list">
                      {#each torrentEntries as entry (entry.index)}
                        <li>
                          <label class="playlist-item">
                            <input type="checkbox" class="checkbox" checked={selectedTorrentFiles.has(entry.index)} onchange={() => toggleTorrentFile(entry.index)} />
                            <span class="playlist-title">{entry.path}</span>
                            <span class="torrent-size">{formatBytes(entry.size_bytes)}</span>
                          </label>
                        </li>
                      {/each}
                    </ul>
                  {/if}
                </div>
              {/if}
              {#if cookieHint}
                <p class="cookie-hint" class:expired={cookieHint === "expired"} role="status">
                  <span>{cookieHint === "expired" ? $t("librebox.cookie_hint_expired") : $t("librebox.cookie_hint_stale")}</span>
                  <button type="button" class="text-link" onclick={() => goto("/settings?tab=cookies")}>{$t("librebox.cookie_hint_action")}</button>
                </p>
              {/if}
              {#if COURSE_PLATFORMS.has(libreState.info.platform)}
                {#if coursesPluginInstalled === false}
                  <p class="course-upsell">{$t('librebox.courses_plugin_needed')}</p>
                  <button class="btn btn-primary btn-xl" onclick={() => goto("/marketplace")}>{$t('librebox.install_courses_plugin')}</button>
                {:else}
                  <p class="course-upsell">{$t('librebox.courses_plugin_ready')}</p>
                  <button class="btn btn-primary btn-xl" onclick={handleAction}>{$t(libreState.info.platform === "udemy" ? 'librebox.go_to_udemy' : 'librebox.go_to_hotmart')}</button>
                {/if}
              {:else}
                {@const playlistBlocked = wantsList(libreState.info) && playlistEntries.length > 0 && selectedPlaylistItems.size === 0}
                {@const torrentBlocked = torrentEntries.length > 0 && selectedTorrentFiles.size === 0}
                {#if libreState.info.platform === "bilibili"}
                  <BilibiliPreviewExtras {url} accountSlug={selectedCookieSlug && selectedCookieSlug !== "_anonymous" ? selectedCookieSlug : null} />
                {/if}
                <button class="btn btn-primary btn-xl" disabled={playlistBlocked || torrentBlocked} onclick={handleAction}>{$t('librebox.download')}</button>
                {#if libreState.info.platform !== "direct_file"}
                  <details class="options-panel">
                    <summary class="options-toggle">{$t('librebox.options')}</summary>
                    <div class="options-content">
                      <DownloadModeSelector bind:downloadMode onChange={() => { selectedFormatId = null; }} />
                      {#if downloadMode !== "audio"}
                        <QualityPicker bind:selectedQuality {selectedFormatId} {availableHeights} {hasAudioOnly} />
                      {/if}
                      <OutputLocationPicker bind:selectedOutputDir />
                      {#if cookieAccounts.length > 1}
                        <CookieAccountPicker accounts={cookieAccounts} bind:selectedSlug={selectedCookieSlug} />
                      {/if}
                      <details class="options-panel">
                        <summary class="options-toggle">{$t('librebox.advanced')}</summary>
                        <div class="options-content">
                          {#if libreState.info.platform === "vimeo" || libreState.info.platform === "generic"}
                            <div class="referer-input-wrapper">
                              <label class="referer-label" for="referer-input">{$t('librebox.referer_label')}</label>
                              <input id="referer-input" class="input" type="text" placeholder={$t('librebox.referer_placeholder')} bind:value={referer} spellcheck="false" />
                            </div>
                          {/if}
                          {#if libreState.info.content_type !== "playlist"}
                            <div class="timerange-wrapper">
                              <span class="timerange-label">{$t('librebox.timerange_label')}</span>
                              <div class="timerange-inputs">
                                <input class="input timerange-input" type="text" placeholder={$t('librebox.timerange_start')} bind:value={clipStart} spellcheck="false" inputmode="numeric" aria-label={$t('librebox.timerange_start') as string} />
                                <span class="timerange-sep" aria-hidden="true">–</span>
                                <input class="input timerange-input" type="text" placeholder={$t('librebox.timerange_end')} bind:value={clipEnd} spellcheck="false" inputmode="numeric" aria-label={$t('librebox.timerange_end') as string} />
                              </div>
                              <span class="timerange-hint">{$t('librebox.timerange_hint')}</span>
                            </div>
                          {/if}
                          <div class="timerange-wrapper">
                            <span class="timerange-label">{$t('librebox.schedule_label')}</span>
                            <div class="schedule-presets">
                              <button type="button" class="btn" onclick={() => setSchedulePreset('1h')}>{$t('librebox.schedule_1h')}</button>
                              <button type="button" class="btn" onclick={() => setSchedulePreset('tonight')}>{$t('librebox.schedule_tonight')}</button>
                              <button type="button" class="btn" onclick={() => setSchedulePreset('1d')}>{$t('librebox.schedule_1d')}</button>
                              {#if scheduleAt || scheduleStop}
                                <button type="button" class="btn" onclick={() => { scheduleAt = ""; scheduleStop = ""; }}>{$t('librebox.schedule_clear')}</button>
                              {/if}
                            </div>
                            <div class="timerange-inputs schedule-row">
                              <input class="input schedule-date" type="date" value={schedulePart(scheduleAt, "date")} oninput={(e) => { scheduleAt = withSchedulePart(scheduleAt, "date", e.currentTarget.value); }} aria-label={$t('librebox.schedule_start') as string} />
                              <input class="input schedule-time" type="time" step="60" value={schedulePart(scheduleAt, "time")} oninput={(e) => { scheduleAt = withSchedulePart(scheduleAt, "time", e.currentTarget.value); }} aria-label={$t('librebox.schedule_start') as string} />
                              <span class="timerange-sep" aria-hidden="true">–</span>
                              <input class="input schedule-date" type="date" value={schedulePart(scheduleStop, "date")} oninput={(e) => { scheduleStop = withSchedulePart(scheduleStop, "date", e.currentTarget.value); }} aria-label={$t('librebox.schedule_stop') as string} />
                              <input class="input schedule-time" type="time" step="60" value={schedulePart(scheduleStop, "time")} oninput={(e) => { scheduleStop = withSchedulePart(scheduleStop, "time", e.currentTarget.value); }} aria-label={$t('librebox.schedule_stop') as string} />
                            </div>
                            <span class="timerange-hint">{$t('librebox.schedule_hint')}</span>
                          </div>
                          <FormatSelector
                            platform={libreState.info.platform}
                            isPlaylist={libreState.info.content_type === "playlist"}
                            bind:formats
                            bind:selectedFormatId
                            {loadingFormats}
                            {formatError}
                            onLoadFormats={loadFormats}
                            onSelectFormat={selectFormat}
                            onClearFormat={clearFormatSelection}
                            onPresetBest={presetBest}
                            onPresetMusic={presetMusic}
                          />
                        </div>
                      </details>
                    </div>
                  </details>
                {/if}
              {/if}
            {:else if libreState.kind === "preparing"}
              <h2 class="platform">{$t("librebox.preparing")}</h2>
            {:else if libreState.kind === "error"}
              <div class="notice notice-danger" role="alert">
                <div class="notice-body">{libreState.message}</div>
              </div>
              <button type="button" class="btn btn-lg retry" onclick={handleRetry}>{$t("librebox.retry")}</button>
            {/if}
          </HomeInspector>
        </div>
      {/if}
    {/if}
  </div>

  {#if showP2pSendDialog}
    <P2pSendDialog onClose={() => { showP2pSendDialog = false; }} />
  {/if}

  {#if p2pReceiveCode}
    <P2pReceiveDialog
      code={p2pReceiveCode}
      onAccept={handleP2pAccept}
      onReject={handleP2pReject}
    />
  {/if}
</div>

<style>
  .home {
    --action-width: 232px;
    position: relative;
    flex: 1;
    min-height: 0;
    height: 100%;
    overflow: hidden;
    container: home / inline-size;
  }

  .scroll {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    padding: clamp(var(--space-4), 5cqw, 56px);
    padding-block: var(--space-4) var(--space-5);
  }

  .dock {
    margin-block-start: auto;
  }

  .home[data-open="true"] .dock {
    margin-block-start: 0;
  }

  /* Where the picture is printed. At rest the arrow lands on the field's button. */
  .slot {
    position: absolute;
    inset-block: var(--space-1) calc(var(--dock) + var(--space-5) + var(--space-3));
    inset-inline-end: 0;
    width: calc(2 * clamp(var(--space-4), 5cqw, 56px) + var(--action-width));
    pointer-events: none;
  }

  .home[data-open="true"] .slot {
    inset-block: calc(var(--dock) + var(--space-7)) var(--space-5);
    inset-inline-end: clamp(var(--space-4), 5cqw, 56px);
    width: 35cqw;
  }

  /* Small enough for the pale dots around the arrow to end before the form begins. */
  .home[data-advanced="true"] .slot {
    inset-block: var(--space-5);
    width: 25cqw;
  }

  .under {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 var(--space-4);
    padding-block-start: var(--space-3);
  }

  .status {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 40px;
    margin: 0;
    font-size: var(--text-md);
    color: var(--text-muted);
  }

  .status strong {
    color: var(--text);
    font-weight: 650;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .status .text-link {
    flex-shrink: 0;
  }

  .home[data-open="true"] .status:empty {
    display: none;
  }

  .panel-column {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    width: min(47cqw, 580px);
    padding-block: var(--space-6);
  }

  .platform,
  .batch h2 {
    margin: 0;
    font-size: var(--text-3xl);
    line-height: 1.05;
    font-weight: 750;
    letter-spacing: var(--track-tight);
  }

  .retry {
    align-self: flex-start;
  }

  .batch {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  .batch p {
    margin: var(--space-2) 0 0;
    font-size: var(--text-md);
    line-height: var(--leading-md);
    color: var(--text-muted);
  }

  .batch-links {
    max-height: 40vh;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
    border-block: var(--hairline) solid var(--separator);
  }

  .batch-links li {
    padding-block: var(--space-2);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    color: var(--text-muted);
  }

  .batch-links li + li {
    border-top: var(--hairline) solid var(--separator);
  }

  .external {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding-block-end: var(--space-2);
    font-size: var(--text-md);
  }

  .external-title {
    font-weight: 650;
    white-space: nowrap;
  }

  .external-url {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    color: var(--text-muted);
  }

  .text-link {
    display: inline-flex;
    align-items: center;
    min-height: 28px;
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    font-weight: 550;
    color: var(--accent-hi);
    cursor: pointer;
  }

  .text-link:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .text-link:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 2px;
  }

  .advanced {
    gap: var(--space-4);
    padding-block: 0;
  }

  .back {
    align-self: flex-start;
  }

  /* playlist and torrent pickers */
  .playlist-picker {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .playlist-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .playlist-count {
    font-size: var(--text-base);
    font-weight: 650;
    font-variant-numeric: tabular-nums;
  }

  .playlist-bulk {
    display: flex;
    gap: var(--space-4);
    font-size: var(--text-base);
  }

  .playlist-status {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .playlist-list {
    max-height: 260px;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
    border-block: var(--hairline) solid var(--separator);
  }

  .playlist-list li + li {
    border-top: var(--hairline) solid var(--separator);
  }

  .playlist-item {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 36px;
    font-size: var(--text-base);
    cursor: pointer;
  }

  .playlist-item:hover {
    background: var(--fill-1);
  }

  .playlist-idx {
    flex-shrink: 0;
    min-width: 2ch;
    color: var(--text-dim);
    font-variant-numeric: tabular-nums;
  }

  .playlist-title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .torrent-size {
    flex-shrink: 0;
    color: var(--text-muted);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
  }

  .options-panel {
    border-top: var(--hairline) solid var(--separator);
  }

  .options-toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 44px;
    font-size: var(--text-md);
    font-weight: 550;
    cursor: pointer;
    list-style: none;
  }

  .options-toggle::-webkit-details-marker {
    display: none;
  }

  .options-toggle::after {
    content: "";
    width: 8px;
    height: 8px;
    margin-inline-end: var(--space-1);
    border-inline-end: 1.6px solid currentColor;
    border-block-end: 1.6px solid currentColor;
    transform: translateY(-2px) rotate(45deg);
    transition: transform var(--duration-fast) var(--ease-out);
  }

  .options-panel[open] > .options-toggle::after {
    transform: translateY(2px) rotate(225deg);
  }

  .options-toggle:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 2px;
  }

  .options-content {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    padding-block: var(--space-2) var(--space-5);
  }

  .referer-input-wrapper,
  .timerange-wrapper {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .referer-label,
  .timerange-label {
    font-size: var(--text-base);
    font-weight: 600;
  }

  .timerange-inputs {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .timerange-input {
    width: 104px;
    font-variant-numeric: tabular-nums;
  }

  .timerange-hint {
    font-size: var(--text-sm);
    color: var(--text-muted);
  }

  .schedule-presets {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .schedule-date {
    flex: 1 1 140px;
  }

  .schedule-time {
    flex: 0 1 104px;
  }

  .course-upsell {
    margin: 0;
    font-size: var(--text-md);
    line-height: var(--leading-md);
    color: var(--text-muted);
  }

  .cookie-hint {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--space-2);
    margin: 0;
    font-size: var(--text-base);
    color: var(--warning);
  }

  .cookie-hint.expired {
    color: var(--error);
  }

  .sr-only {
    position: absolute;
    clip-path: inset(50%);
    white-space: nowrap;
    pointer-events: none;
  }

  @container home (max-width: 640px) {
    .slot {
      width: 100%;
    }

    .home[data-open="true"] .slot,
    .home[data-advanced="true"] .slot {
      inset-block: var(--space-3) auto;
      width: 96px;
      height: 96px;
    }

    .slot {
      --action-width: 0px;
    }

    .home[data-open="true"] .scroll {
      padding-block-start: 116px;
    }

    .panel-column {
      width: 100%;
    }
  }
</style>
