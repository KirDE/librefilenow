<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import PluginGuard from "$components/plugins/PluginGuard.svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { listen, type UnlistenFn } from "@tauri-apps/api/event";
  import { open } from "@tauri-apps/plugin-dialog";
  import { onMount } from "svelte";
  import { t } from "$lib/i18n";
  import { pluginInvoke } from "$lib/plugin-invoke";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import {
    getFiles,
    getOptions,
    getHwAccel,
    addFiles,
    removeFile,
    clearFiles,
    updateFileProbe,
    markFileProbing,
    markFileConverting,
    updateOptions,
    setHwAccel,
    type ProbeInfo,
    type HwAccelInfo,
  } from "$lib/stores/convert-store.svelte";

  type PluginStatus =
    | "checking"
    | "ready"
    | "needs-restart"
    | "not-installed"
    | "incompatible"
    | "load-failed";
  type PluginLoadError = {
    message: string;
    kind: string;
    plugin_abi?: number | null;
    expected_abi?: number | null;
  };
  let pluginStatus = $state<PluginStatus>("checking");
  let loadError = $state<PluginLoadError | null>(null);

  async function checkPluginStatus() {
    try {
      const plugins = await invoke<{
        id: string;
        enabled: boolean;
        loaded: boolean;
        load_error?: PluginLoadError | null;
      }[]>("list_plugins");
      const plugin = plugins.find((p) => p.id === "convert");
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

    return () => {
      destroyed = true;
      pluginsUnlisten?.();
      pluginsUnlisten = null;
    };
  });

  let files = $derived(getFiles());
  let options = $derived(getOptions());
  let hwAccel = $derived(getHwAccel());
  let converting = $state(false);

  async function selectFiles() {
    const selected = await open({
      multiple: true,
      title: $t("convert.select_files"),
      filters: [
        {
          name: "Media",
          extensions: [
            "mp4", "mkv", "avi", "mov", "webm", "flv", "wmv", "m4v",
            "mp3", "wav", "flac", "aac", "ogg", "m4a", "wma", "opus",
          ],
        },
      ],
    });
    if (selected) {
      const paths = Array.isArray(selected) ? selected : [selected];
      addFiles(paths);
      for (const path of paths) {
        const file = getFiles().find((f) => f.path === path);
        if (file && file.status === "idle") {
          await probeFile(file.id, path);
        }
      }
    }
  }

  async function selectFolder() {
    const selected = await open({
      directory: true,
      title: $t("convert.select_folder"),
    });
    if (selected) {
      addFiles([selected]);
    }
  }

  async function probeFile(id: number, path: string) {
    markFileProbing(id);
    try {
      const info = await pluginInvoke<ProbeInfo>("convert", "probe_file", { path });
      updateFileProbe(id, info);
    } catch (e: any) {
      showToast("error", typeof e === "string" ? e : e.message ?? $t("convert.probe_failed"));
    }
  }

  async function loadHwAccel() {
    try {
      const info = await pluginInvoke<HwAccelInfo>("convert", "get_hwaccel_info");
      setHwAccel(info);
    } catch {
    }
  }

  $effect(() => {
    if (!hwAccel) {
      loadHwAccel();
    }
  });

  function getOutputPath(inputPath: string): string {
    const ext = options.outputFormat || "mp4";
    const lastDot = inputPath.lastIndexOf(".");
    const base = lastDot > 0 ? inputPath.substring(0, lastDot) : inputPath;
    return `${base}_converted.${ext}`;
  }

  async function startConversion() {
    const readyFiles = files.filter((f) => f.status === "ready" || f.status === "idle");
    if (readyFiles.length === 0) return;

    converting = true;

    for (const file of readyFiles) {
      if (!converting) break;

      const outputPath = getOutputPath(file.path);
      const convOptions = {
        input_path: file.path,
        output_path: outputPath,
        video_codec: options.videoCodec === "auto" ? null : options.videoCodec || null,
        audio_codec: options.audioCodec === "auto" ? null : options.audioCodec || null,
        resolution: options.resolution === "original" ? null : options.resolution || null,
        video_bitrate: options.videoBitrate || null,
        audio_bitrate: options.audioBitrate || null,
        sample_rate: null,
        fps: null,
        trim_start: options.trimStart || null,
        trim_end: options.trimEnd || null,
        additional_input_args: null,
        additional_output_args: null,
        preset: options.preset === "medium" ? null : options.preset || null,
      };

      try {
        const conversionId = await pluginInvoke<number>("convert", "convert_file", { options: convOptions });
        markFileConverting(file.id, conversionId);
        await waitForConversion(conversionId);
      } catch (e: any) {
        showToast("error", typeof e === "string" ? e : e.message ?? $t("convert.conversion_failed"));
      }
    }

    converting = false;
  }

  function waitForConversion(conversionId: number): Promise<void> {
    return new Promise((resolve) => {
      const interval = setInterval(() => {
        const current = getFiles().find((f) => f.conversionId === conversionId);
        if (!current || current.status === "complete" || current.status === "error") {
          clearInterval(interval);
          resolve();
        }
      }, 500);
    });
  }

  async function handleCancel() {
    converting = false;
    const activeFile = files.find((f) => f.status === "converting");
    if (activeFile?.conversionId) {
      try {
        await pluginInvoke("convert", "cancel_conversion", { conversionId: activeFile.conversionId });
      } catch {}
    }
  }

  function formatDuration(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  /** "12:04, 1920x1080, h264, aac, 402.0 MB" */
  function describe(probe: ProbeInfo): string {
    const video = probe.streams.find((s) => s.codec_type === "video");
    const audio = probe.streams.find((s) => s.codec_type === "audio");
    return [
      probe.duration_seconds > 0 && formatDuration(probe.duration_seconds),
      video?.width && video.height && `${video.width}x${video.height}`,
      video?.codec_name,
      audio?.codec_name,
      formatSize(probe.file_size_bytes),
    ]
      .filter(Boolean)
      .join(", ");
  }

  let waiting = $derived(files.filter((f) => f.status === "ready" || f.status === "idle").length);
</script>

{#if pluginStatus !== "ready"}
  <PluginGuard status={pluginStatus} detail={loadError?.message} />
{:else}
<div class="convert">
  <header>
    <h1>{$t("convert.title")}</h1>
    <p>{$t("convert.subtitle")}</p>
  </header>

  {#if files.length === 0}
    <div class="empty">
      <button type="button" class="btn btn-xl btn-primary" onclick={selectFiles}>{$t("convert.select_files")}</button>
      <button type="button" class="btn btn-xl" onclick={selectFolder}>{$t("convert.select_folder")}</button>
      <p>{$t("convert.empty_hint")}</p>
    </div>
  {:else}
    <div class="work">
      <section>
        <div class="bar">
          <h2>{$t("convert.file_list")}</h2>
          <button type="button" class="btn btn-ghost" onclick={clearFiles} disabled={converting}>{$t("convert.clear_all")}</button>
          <button type="button" class="btn" onclick={selectFiles}>{$t("convert.add_more")}</button>
        </div>
        <ul>
          {#each files as file (file.id)}
            <li class:active={file.status === "converting"}>
              <div class="file">
                <strong title={file.path}>{file.name}</strong>
                <span>{file.probe ? describe(file.probe) : $t(`convert.status_${file.status}`)}</span>
              </div>
              <span class="state" data-state={file.status}>
                {file.status === "converting" ? `${file.percent.toFixed(0)}%` : $t(`convert.status_${file.status}`)}
              </span>
              {#if file.status !== "converting"}
                <button type="button" class="btn btn-icon btn-ghost" onclick={() => removeFile(file.id)} title={$t("convert.remove")} aria-label="{$t('convert.remove')}: {file.name}">
                  <LineIcon name="close" size={18} />
                </button>
              {:else}
                <div class="progress" role="progressbar" aria-valuenow={Math.round(file.percent)} aria-valuemin="0" aria-valuemax="100" aria-label={file.name}>
                  <div class="progress-fill" style:width="{file.percent}%"></div>
                </div>
              {/if}
            </li>
          {/each}
        </ul>
      </section>

      <section class="options">
        <h2>{$t("convert.options_title")}</h2>
        <label>
          <span>{$t("convert.output_format")}</span>
          <select class="input" value={options.outputFormat} onchange={(e) => updateOptions({ outputFormat: (e.target as HTMLSelectElement).value })}>
        <option value="mp4">MP4</option>
        <option value="mkv">MKV</option>
        <option value="webm">WebM</option>
        <option value="avi">AVI</option>
        <option value="mov">MOV</option>
        <option value="mp3">MP3</option>
        <option value="wav">WAV</option>
        <option value="flac">FLAC</option>
        <option value="aac">AAC</option>
        <option value="ogg">OGG</option>
        <option value="opus">Opus</option>
      </select>
        </label>
        <label>
          <span>{$t("convert.video_codec")}</span>
          <select class="input" value={options.videoCodec} onchange={(e) => updateOptions({ videoCodec: (e.target as HTMLSelectElement).value })}>
        <option value="auto">{$t('convert.auto')}</option>
        <option value="libx264">H.264 (x264)</option>
        <option value="libx265">H.265 (x265)</option>
        <option value="libvpx-vp9">VP9</option>
        <option value="libaom-av1">AV1</option>
        {#if hwAccel?.recommended_video_encoder}
          <option value={hwAccel.recommended_video_encoder}>{hwAccel.recommended_video_encoder} (GPU)</option>
        {/if}
        <option value="copy">Copy (no re-encode)</option>
      </select>
        </label>
        <label>
          <span>{$t("convert.audio_codec")}</span>
          <select class="input" value={options.audioCodec} onchange={(e) => updateOptions({ audioCodec: (e.target as HTMLSelectElement).value })}>
        <option value="auto">{$t('convert.auto')}</option>
        <option value="aac">AAC</option>
        <option value="libmp3lame">MP3</option>
        <option value="libvorbis">Vorbis</option>
        <option value="libopus">Opus</option>
        <option value="flac">FLAC</option>
        <option value="copy">Copy (no re-encode)</option>
      </select>
        </label>
        <label>
          <span>{$t("convert.resolution")}</span>
          <select class="input" value={options.resolution} onchange={(e) => updateOptions({ resolution: (e.target as HTMLSelectElement).value })}>
        <option value="original">{$t('convert.original')}</option>
        <option value="3840x2160">4K (3840x2160)</option>
        <option value="1920x1080">1080p</option>
        <option value="1280x720">720p</option>
        <option value="854x480">480p</option>
        <option value="640x360">360p</option>
      </select>
        </label>
        <label>
          <span>{$t("convert.preset")}</span>
          <select class="input" value={options.preset} onchange={(e) => updateOptions({ preset: (e.target as HTMLSelectElement).value })}>
        <option value="ultrafast">Ultrafast</option>
        <option value="fast">Fast</option>
        <option value="medium">Medium</option>
        <option value="slow">Slow</option>
        <option value="veryslow">Very Slow</option>
      </select>
        </label>
        <label>
          <span>{$t("convert.trim_start")}</span>
          <input type="text" class="input" placeholder="00:00:00" value={options.trimStart} onchange={(e) => updateOptions({ trimStart: (e.target as HTMLInputElement).value })} />
        </label>
        <label>
          <span>{$t("convert.trim_end")}</span>
          <input type="text" class="input" placeholder="00:00:00" value={options.trimEnd} onchange={(e) => updateOptions({ trimEnd: (e.target as HTMLInputElement).value })} />
        </label>
        <div class="run">
          {#if converting}
            <button type="button" class="btn btn-xl" onclick={handleCancel}>{$t("convert.cancel")}</button>
          {:else}
            <button type="button" class="btn btn-xl btn-primary" onclick={startConversion} disabled={waiting === 0}>{$t("convert.convert_btn")}</button>
          {/if}
        </div>
      </section>
    </div>
  {/if}

  {#if hwAccel}
    <p class="hardware">
      {hwAccel.recommended_video_encoder
        ? $t("convert.hwaccel_detected", { encoder: hwAccel.recommended_video_encoder })
        : $t("convert.hwaccel_none")}
    </p>
  {/if}
</div>
{/if}

<style>
  .convert {
    width: 100%;
    max-width: 1200px;
    padding: var(--space-5) clamp(var(--space-4), 5cqw, 56px) var(--space-8);
    container: convert / inline-size;
  }

  header,
  .empty {
    display: grid;
    gap: var(--space-3);
  }

  h1 {
    margin: 0;
    font-size: var(--text-poster-md);
    line-height: var(--leading-poster);
    font-weight: 750;
    letter-spacing: -0.045em;
  }

  p {
    max-width: 60ch;
    margin: 0;
    font-size: var(--text-md);
    line-height: 1.5;
    color: var(--text-muted);
  }

  .empty {
    grid-template-columns: auto auto 1fr;
    justify-items: start;
    margin-block-start: var(--space-6);
    padding-block-start: var(--space-5);
    border-top: 3px solid var(--text);
  }

  .empty p {
    grid-column: 1 / -1;
  }

  .work {
    display: grid;
    grid-template-columns: minmax(0, 1.5fr) minmax(280px, 1fr);
    gap: var(--space-6) var(--space-7);
    margin-block-start: var(--space-6);
  }

  .bar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding-block-end: var(--space-2);
  }

  h2 {
    flex: 1;
    margin: 0;
    font-size: var(--text-xl);
    line-height: 34px;
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    border-top: 3px solid var(--text);
  }

  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: var(--space-1) var(--space-3);
    min-height: 60px;
    padding-block: var(--space-2);
    border-bottom: var(--hairline) solid var(--separator);
  }

  li .progress {
    grid-column: 1 / -1;
  }

  .file {
    display: grid;
    min-width: 0;
  }

  .file strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--text-md);
    font-weight: 600;
  }

  .file span,
  .state {
    font-size: var(--text-base);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .active .state {
    font-family: var(--font-display);
    font-size: var(--text-xl);
    font-weight: 700;
    color: var(--text);
  }

  .state[data-state="complete"] {
    color: var(--success);
  }

  .state[data-state="error"] {
    color: var(--danger);
  }

  .options {
    display: grid;
    align-content: start;
  }

  .options h2 {
    padding-block-end: var(--space-2);
    border-bottom: 3px solid var(--text);
  }

  .options label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding-block: var(--space-2);
    border-bottom: var(--hairline) solid var(--separator);
  }

  .options label .input {
    width: min(190px, 56%);
  }

  .run {
    padding-block-start: var(--space-4);
  }

  .run .btn {
    width: 100%;
  }

  .hardware {
    margin-block-start: var(--space-5);
    font-size: var(--text-base);
  }

  @container convert (max-width: 760px) {
    .work {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @container convert (max-width: 560px) {
    h1 {
      font-size: var(--text-poster-sm);
    }

    .empty {
      grid-template-columns: minmax(0, 1fr);
      justify-items: stretch;
    }
  }
</style>
