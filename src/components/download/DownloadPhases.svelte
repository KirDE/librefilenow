<script lang="ts">
  import { t } from "$lib/i18n";
  import { phaseKey } from "$lib/downloads/queue-item";
  import type { CommandRecord, StreamInfo } from "$lib/stores/download-store.svelte";

  type Props = {
    phase: string;
    plannedFormats?: string[] | null;
    stream?: StreamInfo | null;
    streamsDone?: StreamInfo[];
    fragmentIndex?: number | null;
    fragmentCount?: number | null;
    command?: CommandRecord | null;
    downloadMode?: string | null;
  };

  let {
    phase,
    plannedFormats = null,
    stream = null,
    streamsDone = [],
    fragmentIndex = null,
    fragmentCount = null,
    command = null,
    downloadMode = null,
  }: Props = $props();

  type Step = "info" | "video" | "audio" | "download" | "merge" | "finish";

  const hasVideo = (s: StreamInfo | null | undefined) => !!s?.vcodec && s.vcodec !== "none";
  const hasAudio = (s: StreamInfo | null | undefined) => !!s?.acodec && s.acodec !== "none";

  // Dois streams (bv+ba) → trilho completo; um stream (muxado ou só áudio) →
  // trilho curto. Decidido pelo plano que o yt-dlp anunciou; se ainda não
  // anunciou, pelo que já vimos passar.
  let multi = $derived.by(() => {
    if (plannedFormats && plannedFormats.length > 0) return plannedFormats.length > 1;
    if (downloadMode === "audio") return false;
    return streamsDone.length > 0 && !!stream;
  });

  let steps = $derived<Step[]>(multi ? ["info", "video", "audio", "merge", "finish"] : ["info", "download", "finish"]);

  let activeIndex = $derived.by(() => {
    const last = steps.length - 1;
    switch (phase) {
      case "preparing":
      case "fetching_info":
      case "queued_starting":
      case "queued":
        return 0;
      case "starting":
      case "connecting":
      case "waiting_rate_limit":
        return 1;
      case "downloading_video":
        return 1;
      case "downloading_audio":
        return multi ? 2 : 1;
      case "downloading":
      case "stalled":
        if (multi) return hasAudio(stream) && !hasVideo(stream) ? 2 : streamsDone.some(hasVideo) ? 2 : 1;
        return 1;
      case "merging":
        return multi ? 3 : last;
      case "extracting_audio":
      case "embedding_subtitles":
      case "postprocessing":
      case "finalizing":
        return last;
      default:
        return 1;
    }
  });

  let stepLabel = (s: Step) => $t(`downloads.steps.${s}`) as string;

  let details = $derived.by(() => {
    const out: string[] = [];
    if (fragmentCount && fragmentCount > 1) {
      out.push($t("downloads.detail.fragments", { index: String(fragmentIndex ?? 0), count: String(fragmentCount) }) as string);
    }
    if (command) {
      if (command.overridden) {
        out.push($t("downloads.detail.custom_command") as string);
      } else {
        if (command.connections > 1) {
          out.push($t("downloads.detail.connections", { count: String(command.connections) }) as string);
        }
        if (command.engine === "aria2c") out.push("aria2c");
        if (command.max_attempts > 1 && command.attempt > 1) {
          out.push($t("downloads.detail.attempt", { attempt: String(command.attempt), max: String(command.max_attempts) }) as string);
        }
        if (command.player_client && command.player_client !== "default") {
          out.push($t("downloads.detail.client", { client: command.player_client }) as string);
        }
      }
    }
    return out;
  });
</script>

<div class="phases">
  <ol aria-label={$t(phaseKey(phase))}>
    {#each steps as step, i (step)}
      <li class:done={i < activeIndex} aria-current={i === activeIndex ? "step" : undefined}>{stepLabel(step)}</li>
    {/each}
  </ol>
  {#if details.length > 0}<p>{details.join(", ")}</p>{/if}
</div>

<style>
  .phases {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0 var(--space-4);
    font-size: var(--text-sm);
    line-height: 24px;
    color: var(--text-dim);
  }

  ol {
    display: flex;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    border-bottom: 2px solid var(--separator);
  }

  .done {
    border-color: var(--progress);
    color: var(--text-muted);
  }

  [aria-current="step"] {
    border-color: var(--accent);
    color: var(--text);
    font-weight: 650;
  }

  p {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
</style>
