<script lang="ts">
  import { toBody } from "$lib/to-body";
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
  import { t } from "$lib/i18n";
  import { showToast } from "$lib/stores/toast-store.svelte";

  let { onClose }: { onClose: () => void } = $props();

  type Cue = { start_ms: number; end_ms: number; text: string };

  let cues = $state<Cue[]>([]);
  let loadedPath = $state("");
  let busy = $state(false);
  let shiftMs = $state(0);
  let findText = $state("");
  let replaceText = $state("");
  let targetLang = $state("");
  let grammarStyle = $state<"original" | "formal" | "casual">("original");
  let tpOldA = $state("");
  let tpNewA = $state("");
  let tpOldB = $state("");
  let tpNewB = $state("");
  let peaks = $state<number[]>([]);
  let shots = $state<number[]>([]);
  let durationMs = $derived(cues.length ? cues[cues.length - 1].end_ms : 0);

  function err(e: unknown) {
    const raw = typeof e === "string" ? e : ($t("common.error") as string);
    const msg =
      raw === "ai_not_configured"
        ? ($t("downloads.sw.not_configured") as string)
        : raw === "translation_mismatch"
          ? ($t("downloads.sw.translate_mismatch") as string)
          : raw === "grammar_mismatch"
            ? ($t("downloads.sw.grammar_mismatch") as string)
            : raw;
    showToast("error", msg);
  }

  function fmt(ms: number): string {
    const s = Math.floor(ms / 1000);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const milli = ms % 1000;
    const p = (n: number, l = 2) => String(n).padStart(l, "0");
    return `${p(h)}:${p(m)}:${p(sec)},${p(milli, 3)}`;
  }

  function parseTime(v: string, fallback: number): number {
    const m = v.trim().match(/^(\d+):(\d{1,2}):(\d{1,2})[,.](\d{1,3})$/);
    if (!m) return fallback;
    return (
      (parseInt(m[1]) * 3600 + parseInt(m[2]) * 60 + parseInt(m[3])) * 1000 +
      parseInt(m[4].padEnd(3, "0"))
    );
  }

  async function loadFile() {
    const sel = await openDialog({
      multiple: false,
      filters: [{ name: "Subtitles", extensions: ["srt", "vtt", "ass"] }],
    });
    if (!sel || typeof sel !== "string") return;
    busy = true;
    try {
      cues = await invoke<Cue[]>("subtitle_load", { path: sel });
      loadedPath = sel;
      peaks = [];
      shots = [];
    } catch (e) {
      err(e);
    } finally {
      busy = false;
    }
  }

  async function loadMedia() {
    const sel = await openDialog({ multiple: false });
    if (!sel || typeof sel !== "string") return;
    busy = true;
    try {
      peaks = await invoke<number[]>("waveform_peaks", { input: sel, buckets: 600 });
      shots = await invoke<number[]>("detect_shot_changes", { input: sel, threshold: 0.4 });
    } catch (e) {
      err(e);
    } finally {
      busy = false;
    }
  }

  function applyShift() {
    if (!shiftMs) return;
    cues = cues.map((c) => ({
      ...c,
      start_ms: Math.max(0, c.start_ms + shiftMs),
      end_ms: Math.max(0, c.end_ms + shiftMs),
    }));
  }

  function applyReplace() {
    if (!findText) return;
    let n = 0;
    cues = cues.map((c) => {
      if (c.text.includes(findText)) n++;
      return { ...c, text: c.text.split(findText).join(replaceText) };
    });
    showToast("info", $t("downloads.sw.replaced", { count: n }) as string);
  }

  function mergeWithNext(i: number) {
    if (i >= cues.length - 1) return;
    const a = cues[i];
    const b = cues[i + 1];
    const merged: Cue = {
      start_ms: a.start_ms,
      end_ms: b.end_ms,
      text: `${a.text} ${b.text}`.trim(),
    };
    cues = [...cues.slice(0, i), merged, ...cues.slice(i + 2)];
  }

  function splitCue(i: number) {
    const c = cues[i];
    const mid = Math.floor((c.start_ms + c.end_ms) / 2);
    if (mid <= c.start_ms || mid >= c.end_ms) return;
    const words = c.text.split(/\s+/);
    const half = Math.ceil(words.length / 2);
    const first: Cue = {
      start_ms: c.start_ms,
      end_ms: mid,
      text: words.slice(0, half).join(" "),
    };
    const second: Cue = {
      start_ms: mid,
      end_ms: c.end_ms,
      text: words.slice(half).join(" "),
    };
    cues = [...cues.slice(0, i), first, second, ...cues.slice(i + 1)];
  }

  function qc(i: number): string | null {
    const c = cues[i];
    if (c.end_ms <= c.start_ms) return $t("downloads.sw.qc_negative") as string;
    if (i < cues.length - 1 && cues[i + 1].start_ms < c.end_ms)
      return $t("downloads.sw.qc_overlap") as string;
    const secs = (c.end_ms - c.start_ms) / 1000;
    const cps = secs > 0 ? c.text.replace(/\s/g, "").length / secs : 99;
    if (cps > 21) return $t("downloads.sw.qc_fast") as string;
    return null;
  }

  async function translateAll() {
    if (!targetLang.trim() || !cues.length || busy) return;
    busy = true;
    try {
      cues = await invoke<Cue[]>("subtitle_translate", {
        cues,
        targetLang: targetLang.trim(),
      });
      showToast("success", $t("downloads.sw.translated") as string);
    } catch (e) {
      err(e);
    } finally {
      busy = false;
    }
  }

  async function grammarFix() {
    if (!cues.length || busy) return;
    busy = true;
    try {
      cues = await invoke<Cue[]>("subtitle_grammar_fix", {
        cues,
        style: grammarStyle,
      });
      showToast("success", $t("downloads.sw.grammar_done") as string);
    } catch (e) {
      err(e);
    } finally {
      busy = false;
    }
  }

  function autoFix() {
    if (!cues.length) return;
    const MIN_MS = 700;
    const MAX_LINE = 42;
    let changes = 0;

    let next = cues
      .filter((c) => c.text.trim().length > 0)
      .map((c) => ({ ...c, text: c.text.trim() }))
      .sort((a, b) => a.start_ms - b.start_ms);
    if (next.length !== cues.length) changes += cues.length - next.length;

    for (let i = 0; i < next.length; i++) {
      const c = next[i];
      if (c.end_ms <= c.start_ms) {
        c.end_ms = c.start_ms + MIN_MS;
        changes++;
      }
      if (c.end_ms - c.start_ms < MIN_MS) {
        c.end_ms = c.start_ms + MIN_MS;
        changes++;
      }
      if (i < next.length - 1 && c.end_ms > next[i + 1].start_ms) {
        c.end_ms = Math.max(c.start_ms + 1, next[i + 1].start_ms - 1);
        changes++;
      }
      if (!c.text.includes("\n") && c.text.length > MAX_LINE) {
        const mid = Math.floor(c.text.length / 2);
        let sp = c.text.lastIndexOf(" ", mid);
        if (sp < 1) sp = c.text.indexOf(" ", mid);
        if (sp > 0) {
          c.text = c.text.slice(0, sp) + "\n" + c.text.slice(sp + 1);
          changes++;
        }
      }
    }

    cues = next;
    showToast(
      changes ? "success" : "info",
      changes
        ? ($t("downloads.sw.autofixed", { count: changes }) as string)
        : ($t("downloads.sw.autofix_none") as string),
    );
  }

  function twoPoint() {
    const oa = parseTime(tpOldA, NaN);
    const na = parseTime(tpNewA, NaN);
    const ob = parseTime(tpOldB, NaN);
    const nb = parseTime(tpNewB, NaN);
    if ([oa, na, ob, nb].some((v) => Number.isNaN(v)) || oa === ob) {
      showToast("error", $t("downloads.sw.tp_invalid") as string);
      return;
    }
    const a = (nb - na) / (ob - oa);
    const b = na - a * oa;
    cues = cues.map((c) => ({
      ...c,
      start_ms: Math.max(0, Math.round(a * c.start_ms + b)),
      end_ms: Math.max(0, Math.round(a * c.end_ms + b)),
    }));
  }

  async function saveAs(format: "srt" | "vtt" | "ass") {
    if (!cues.length) return;
    const path = await saveDialog({
      filters: [{ name: format.toUpperCase(), extensions: [format] }],
    });
    if (!path) return;
    try {
      await invoke("subtitle_save", { path, cues, format });
      showToast("success", $t("downloads.sw.saved") as string);
    } catch (e) {
      err(e);
    }
  }
</script>

<div
  class="dialog-backdrop"
  use:toBody
  role="button"
  tabindex="0"
  onclick={(e) => { if (e.target === e.currentTarget) onClose(); }}
  onkeydown={(e) => { if (e.key === "Escape") onClose(); }}
>
  <div class="panel" role="dialog" aria-modal="true" aria-label={$t('downloads.sw.title') as string}>
    <header class="sheet-head">
      <h2 class="sheet-title">{$t('downloads.sw.title')}</h2>
      <button type="button" class="btn btn-icon" onclick={onClose} aria-label={$t('common.close') as string}>
        <LineIcon name="close" size={16} />
      </button>
    </header>
    <div class="sheet-body">

    <div class="toolbar">
      <button type="button" class="btn" onclick={loadFile}>{$t('downloads.sw.open')}</button>
      <button type="button" class="btn" onclick={loadMedia} disabled={!cues.length}>{$t('downloads.sw.load_media')}</button>
      <button type="button" class="btn btn-primary" onclick={() => saveAs('srt')} disabled={!cues.length}>{$t('downloads.sw.save_srt')}</button>
      <button type="button" class="btn btn-primary" onclick={() => saveAs('vtt')} disabled={!cues.length}>{$t('downloads.sw.save_vtt')}</button>
      <button type="button" class="btn btn-primary" onclick={() => saveAs('ass')} disabled={!cues.length}>{$t('downloads.sw.save_ass')}</button>
    </div>

    {#if cues.length}
      {#if peaks.length}
        <div class="wave" aria-hidden="true">
          {#each peaks as p, idx (idx)}
            <span class="bar" style:height="{Math.max(2, p * 100)}%"></span>
          {/each}
          {#each shots as sec (sec)}
            <span class="shot" style:left="{durationMs ? (sec * 1000 / durationMs) * 100 : 0}%"></span>
          {/each}
        </div>
      {/if}

      <div class="ops">
        <div class="op">
          <input class="input" type="number" bind:value={shiftMs} step="100" />
          <button type="button" class="btn" onclick={applyShift}>{$t('downloads.sw.shift')}</button>
        </div>
        <div class="op">
          <input class="input" type="text" placeholder={$t('downloads.sw.find') as string} bind:value={findText} />
          <input class="input" type="text" placeholder={$t('downloads.sw.replace') as string} bind:value={replaceText} />
          <button type="button" class="btn" onclick={applyReplace}>{$t('downloads.sw.replace_btn')}</button>
        </div>
        <div class="op">
          <input class="input" type="text" placeholder={$t('downloads.sw.target_lang') as string} bind:value={targetLang} />
          <button type="button" class="btn" onclick={translateAll} disabled={busy}>{$t('downloads.sw.translate')}</button>
        </div>
        <div class="op">
          <label for="sw-gstyle">{$t('downloads.sw.grammar_style')}</label>
          <select class="input" id="sw-gstyle" bind:value={grammarStyle}>
            <option value="original">{$t('downloads.sw.style_original')}</option>
            <option value="formal">{$t('downloads.sw.style_formal')}</option>
            <option value="casual">{$t('downloads.sw.style_casual')}</option>
          </select>
          <button type="button" class="btn" onclick={grammarFix} disabled={busy}>{$t('downloads.sw.grammar')}</button>
          <button type="button" class="btn" onclick={autoFix} disabled={busy}>{$t('downloads.sw.autofix')}</button>
        </div>
        <div class="op">
          <input class="input" type="text" placeholder={$t('downloads.sw.tp_old') as string} bind:value={tpOldA} />
          <input class="input" type="text" placeholder={$t('downloads.sw.tp_new') as string} bind:value={tpNewA} />
          <input class="input" type="text" placeholder={$t('downloads.sw.tp_old') as string} bind:value={tpOldB} />
          <input class="input" type="text" placeholder={$t('downloads.sw.tp_new') as string} bind:value={tpNewB} />
          <button type="button" class="btn" onclick={twoPoint}>{$t('downloads.sw.twopoint')}</button>
        </div>
      </div>

      <div class="cues">
        {#each cues as c, i (i)}
          {@const flag = qc(i)}
          <div class="cue" class:flagged={flag}>
            <div class="times">
              <input class="input"
                type="text"
                value={fmt(c.start_ms)}
                onchange={(e) => (c.start_ms = parseTime((e.target as HTMLInputElement).value, c.start_ms))}
              />
              <input class="input"
                type="text"
                value={fmt(c.end_ms)}
                onchange={(e) => (c.end_ms = parseTime((e.target as HTMLInputElement).value, c.end_ms))}
              />
            </div>
            <textarea class="input" bind:value={c.text} rows="2"></textarea>
            <div class="cue-actions">
              <button type="button" class="btn" onclick={() => splitCue(i)}>{$t('downloads.sw.split')}</button>
              <button type="button" class="btn" onclick={() => mergeWithNext(i)} disabled={i >= cues.length - 1}>{$t('downloads.sw.merge')}</button>
            </div>
            {#if flag}<span class="flag">{flag}</span>{/if}
          </div>
        {/each}
      </div>
    {:else}
      <p class="empty">{$t('downloads.sw.empty')}</p>
    {/if}
    </div>
  </div>
</div>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    width: min(920px, 100%);
    max-height: 92vh;
    border-radius: var(--radius-lg);
    background: var(--popup-bg);
    color: var(--text);
    box-shadow: var(--elev-3);
  }

  .sheet-body {
    padding-block-end: var(--space-5);
  }

  .toolbar,
  .op {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .ops {
    display: grid;
    gap: var(--space-2);
    padding-block: var(--space-3);
    border-block: var(--hairline) solid var(--separator);
  }

  .op .input {
    width: auto;
  }

  .op .input[type="text"] {
    flex: 1;
    min-width: 100px;
  }

  .wave {
    position: relative;
    display: flex;
    flex-shrink: 0;
    align-items: flex-end;
    gap: 1px;
    height: 56px;
    overflow: hidden;
    background: var(--fill-1);
  }

  .bar {
    flex: 1;
    min-width: 1px;
    background: var(--accent);
  }

  .shot {
    position: absolute;
    inset-block: 0;
    width: 1px;
    background: var(--cta);
  }

  .cue {
    display: grid;
    grid-template-columns: 132px minmax(0, 1fr) auto;
    align-items: start;
    gap: var(--space-2) var(--space-3);
    padding-block: var(--space-3);
    border-top: var(--hairline) solid var(--separator);
  }

  .times,
  .cue-actions {
    display: grid;
    gap: var(--space-1);
  }

  .times .input {
    font-family: var(--font-mono);
  }

  textarea {
    width: 100%;
    min-height: 64px;
    resize: vertical;
  }

  .flag {
    grid-column: 1 / -1;
    font-size: var(--text-sm);
    font-weight: 550;
    color: var(--warning);
  }

  .empty {
    margin: 0;
    padding-block: var(--space-5);
    color: var(--text-muted);
  }

  @media (max-width: 560px) {
    .cue {
      grid-template-columns: minmax(0, 1fr);
    }

    .times,
    .cue-actions {
      grid-template-columns: 1fr 1fr;
    }
  }
</style>
