<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { t } from "$lib/i18n";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import { formatBytes } from "$lib/stores/download-store.svelte";
  import DialogContainer from "./DialogContainer.svelte";

  type Codec = "hevc" | "h264" | "av1";

  type ReencodeResult = {
    output_path: string;
    encoder_used: string;
    used_hwaccel: boolean;
    original_size_bytes: number;
    new_size_bytes: number;
    savings_pct: number;
    replaced_original: boolean;
  };

  let {
    inputPath = $bindable<string | null>(null),
  }: {
    inputPath?: string | null;
  } = $props();

  let isOpen = $derived(inputPath !== null);
  let codec = $state<Codec>("hevc");
  let replaceOriginal = $state(false);
  let busy = $state(false);

  function close() {
    if (busy) return;
    inputPath = null;
    codec = "hevc";
    replaceOriginal = false;
  }

  async function runReencode() {
    if (!inputPath || busy) return;
    busy = true;
    try {
      const result = await invoke<ReencodeResult>("reencode_video", {
        req: {
          input_path: inputPath,
          output_path: null,
          codec,
          cq: null,
          replace_original: replaceOriginal,
        },
      });
      const saved = formatBytes(result.original_size_bytes - result.new_size_bytes);
      const pct = result.savings_pct.toFixed(0);
      const toastKey = result.replaced_original
        ? "reencode.toast_replaced"
        : "reencode.toast_done";
      showToast(
        "info",
        $t(toastKey, { saved, pct, encoder: result.encoder_used }) as string,
      );
      inputPath = null;
      codec = "hevc";
      replaceOriginal = false;
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      showToast("error", msg);
    } finally {
      busy = false;
    }
  }

  const codecOptions: { id: Codec; titleKey: string; subKey: string; tag?: string }[] = [
    { id: "hevc", titleKey: "reencode.codec_hevc_title", subKey: "reencode.codec_hevc_desc", tag: "recommended" },
    { id: "h264", titleKey: "reencode.codec_h264_title", subKey: "reencode.codec_h264_desc" },
    { id: "av1", titleKey: "reencode.codec_av1_title", subKey: "reencode.codec_av1_desc" },
  ];
</script>

<DialogContainer bind:isOpen onClose={close} titleId="reencode-dialog-title">
  <header class="sheet-head">
    <h2 id="reencode-dialog-title" class="sheet-title">{$t("reencode.title")}</h2>
    <button type="button" class="btn btn-icon" onclick={close} aria-label={$t("common.close")} disabled={busy}>
      <LineIcon name="close" size={16} />
    </button>
  </header>
  <div class="sheet-body">
    {#if inputPath}
      <p class="target" title={inputPath}>{inputPath.split(/[\\/]/).pop()}</p>
    {/if}

    <fieldset disabled={busy}>
      <legend>{$t("reencode.codec_legend")}</legend>
      <div class="sheet-list">
        {#each codecOptions as opt}
          <label class="sheet-option">
            <input class="radio" type="radio" name="codec" value={opt.id} bind:group={codec} />
            <span class="sheet-option-text">
              <span class="sheet-option-title">
                {$t(opt.titleKey)}
                {#if opt.tag === "recommended"}<small>{$t("reencode.tag_recommended")}</small>{/if}
              </span>
              <span class="sheet-option-sub">{$t(opt.subKey)}</span>
            </span>
          </label>
        {/each}
      </div>
    </fieldset>

    <label class="sheet-option replace">
      <input class="checkbox" type="checkbox" bind:checked={replaceOriginal} disabled={busy} />
      <span class="sheet-option-text">
        <span class="sheet-option-title">{$t("reencode.replace_title")}</span>
        <span class="sheet-option-sub">{$t("reencode.replace_desc")}</span>
      </span>
    </label>
  </div>

  <footer class="sheet-foot">
    <button type="button" class="btn btn-lg" onclick={close} disabled={busy}>{$t("common.cancel")}</button>
    <button type="button" class="btn btn-lg btn-primary" onclick={runReencode} disabled={busy || !inputPath}>
      {#if busy}
        <span class="spinner" aria-hidden="true"></span>
        {$t("reencode.encoding")}
      {:else}
        {$t("reencode.start")}
      {/if}
    </button>
  </footer>
</DialogContainer>

<style>
  .target {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--font-mono);
    font-size: var(--text-base);
  }

  fieldset {
    margin: 0;
    padding: 0;
    border: none;
  }

  legend {
    padding: 0 0 var(--space-2);
    font-size: var(--text-md);
    font-weight: 650;
    color: var(--text);
  }

  .replace {
    padding-block: 0;
  }
</style>
