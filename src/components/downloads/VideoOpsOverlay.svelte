<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { invoke } from "@tauri-apps/api/core";
  import DialogContainer from "$components/dialog/DialogContainer.svelte";
  import { t } from "$lib/i18n";

  let { filePath, onClose }: { filePath: string; onClose: () => void } = $props();

  type Stage = "idle" | "review" | "busy" | "done";
  let stage = $state<Stage>("idle");
  let instruction = $state("");
  let trimStart = $state("");
  let trimEnd = $state("");
  let proposedArgs = $state<string[]>([]);
  let outExt = $state("mp4");
  let resultPath = $state("");
  let silenceHint = $state("");
  // Shown in the window itself: a toast would be left behind its backdrop.
  let problem = $state("");

  // Preview antes de aplicar: mede o silencio sem escrever arquivo, para o
  // usuario decidir se o ganho justifica a conversao.
  async function estimateSmartSpeed() {
    if (stage === "busy") return;
    silenceHint = $t("downloads.vop.smart_speed_measuring") as string;
    try {
      const r = await invoke<{ silence_secs: number; saved_percent: number }>(
        "video_op_silence_estimate",
        { input: filePath },
      );
      silenceHint =
        r.saved_percent >= 1
          ? ($t("downloads.vop.smart_speed_estimate", {
              minutes: Math.round(r.silence_secs / 60),
              percent: Math.round(r.saved_percent),
            }) as string)
          : ($t("downloads.vop.smart_speed_no_gain") as string);
    } catch {
      silenceHint = "";
    }
  }

  function fail(e: unknown) {
    const raw = typeof e === "string" ? e : ($t("common.error") as string);
    problem =
      raw === "ai_not_configured"
        ? ($t("downloads.vop.not_configured") as string)
        : raw;
    stage = stage === "busy" ? "idle" : stage;
  }

  async function runPreset(action: string) {
    if (stage === "busy") return;
    stage = "busy";
    problem = "";
    try {
      const r = await invoke<{ output_path: string }>("video_op_preset", {
        input: filePath,
        action,
        start: action === "trim" ? trimStart.trim() || null : null,
        end: action === "trim" ? trimEnd.trim() || null : null,
      });
      resultPath = r.output_path;
      stage = "done";
    } catch (e) {
      fail(e);
    }
  }

  async function propose() {
    if (!instruction.trim() || stage === "busy") return;
    stage = "busy";
    problem = "";
    try {
      const r = await invoke<{ args: string[]; out_ext: string }>(
        "video_op_propose",
        { instruction: instruction.trim() },
      );
      proposedArgs = r.args;
      outExt = r.out_ext;
      stage = "review";
    } catch (e) {
      fail(e);
    }
  }

  async function runProposed() {
    stage = "busy";
    problem = "";
    try {
      const r = await invoke<{ output_path: string }>("video_op_run", {
        input: filePath,
        args: proposedArgs,
        outExt,
      });
      resultPath = r.output_path;
      stage = "done";
    } catch (e) {
      fail(e);
    }
  }
</script>

<DialogContainer isOpen {onClose} titleId="video-ops-title">
  {#snippet children(close)}
    <header class="sheet-head">
      <h2 class="sheet-title" id="video-ops-title">{$t('downloads.vop.title')}</h2>
      <button type="button" class="btn btn-icon" onclick={close} aria-label={$t('common.close') as string}>
        <LineIcon name="close" size={16} />
      </button>
    </header>
    <div class="sheet-body">

    <p class="file" title={filePath}>{filePath}</p>

    {#if stage === "done"}
      <div class="done">
        <p>{$t('downloads.vop.done')}</p>
        <p class="result" title={resultPath}>{resultPath}</p>
        <button type="button" class="btn btn-primary" onclick={close}>{$t('common.close')}</button>
      </div>
    {:else}
      <h3>{$t('downloads.vop.quick_actions')}</h3>
      <div class="quick">
        <button type="button" class="btn" disabled={stage === "busy"} onclick={() => runPreset("extract_audio")}>{$t('downloads.vop.extract_audio')}</button>
        <button type="button" class="btn" disabled={stage === "busy"} onclick={() => runPreset("mute")}>{$t('downloads.vop.mute')}</button>
        <button type="button" class="btn" disabled={stage === "busy"} onclick={() => runPreset("to_mp4")}>{$t('downloads.vop.to_mp4')}</button>
        <button type="button" class="btn" disabled={stage === "busy"} onclick={() => runPreset("to_gif")}>{$t('downloads.vop.to_gif')}</button>
        <button type="button" class="btn" disabled={stage === "busy"} onclick={() => runPreset("voice_boost")}>{$t('downloads.vop.voice_boost')}</button>
        <button type="button" class="btn" disabled={stage === "busy"} onclick={() => { void estimateSmartSpeed(); }}>{$t('downloads.vop.smart_speed_check')}</button>
        <button type="button" class="btn" disabled={stage === "busy"} onclick={() => runPreset("smart_speed")}>{$t('downloads.vop.smart_speed')}</button>
      </div>

      <div class="trim">
        <input class="input" type="text" placeholder={$t('downloads.vop.trim_start')} bind:value={trimStart} />
        <input class="input" type="text" placeholder={$t('downloads.vop.trim_end')} bind:value={trimEnd} />
        <button type="button" class="btn" disabled={stage === "busy"} onclick={() => runPreset("trim")}>{$t('downloads.vop.trim')}</button>
      </div>

      {#if silenceHint}
        <p class="hint">{silenceHint}</p>
      {/if}

      <h3>{$t('downloads.vop.nl_label')}</h3>
      <div class="nl">
        <input
          class="input"
          type="text"
          placeholder={$t('downloads.vop.nl_placeholder')}
          bind:value={instruction}
          onkeydown={(e) => { if (e.key === "Enter") propose(); }}
        />
        <button type="button" class="btn" disabled={!instruction.trim() || stage === 'busy'} onclick={propose}>
          {$t('downloads.vop.propose')}
        </button>
      </div>

      {#if stage === "review"}
        <div class="review">
          <span class="review-title">{$t('downloads.vop.review_title')}</span>
          <code>ffmpeg -i … {proposedArgs.join(" ")} …{outExt}</code>
          <span class="hint">{$t('downloads.vop.review_hint')}</span>
          <button type="button" class="btn btn-primary" onclick={runProposed}>{$t('downloads.vop.run')}</button>
        </div>
      {/if}

      {#if stage === "busy"}
        <p class="busy">{$t('downloads.vop.processing')}</p>
      {/if}
    {/if}
    {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
    </div>
  {/snippet}
</DialogContainer>

<style>
  .sheet-body {
    padding-block-end: var(--space-5);
  }

  .file,
  .result {
    flex-shrink: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--font-mono);
    font-size: var(--text-sm);
  }

  h3 {
    margin: 0;
    font-size: var(--text-md);
    font-weight: 650;
    color: var(--text);
  }

  .quick,
  .trim,
  .nl {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .trim .input,
  .nl .input {
    flex: 1;
    min-width: 120px;
    width: auto;
  }

  .review,
  .done {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
  }

  .review {
    padding-block-start: var(--space-3);
    border-top: 3px solid var(--text);
  }

  .review code {
    word-break: break-all;
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    color: var(--text);
  }

  .review-title {
    font-weight: 650;
    color: var(--text);
  }

  .hint {
    font-size: var(--text-base);
  }

  .problem {
    color: var(--error);
  }
</style>
