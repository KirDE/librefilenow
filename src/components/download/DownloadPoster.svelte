<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import type { LineIconName } from "$lib/icons/line-icons";
  import type { QueueKind } from "$lib/stores/download-store.svelte";

  let {
    src = null,
    kind = "generic",
    durationSeconds = null,
  }: { src?: string | null; kind?: QueueKind | null; durationSeconds?: number | null } = $props();

  // With no picture (audio, a direct file, a thumbnail that failed) the icon says what it is.
  const ICONS: Partial<Record<QueueKind, LineIconName>> = {
    video: "video",
    audio: "audio",
    image: "image",
    pdf: "document",
    book: "book",
    webpage: "globe",
    telegram_media: "telegram",
    course_lesson: "courses",
  };

  let failed = $state(false);
  $effect(() => {
    // The thumbnail often arrives after the first render: try again.
    void src;
    failed = false;
  });

  function duration(total: number): string {
    const s = Math.max(0, Math.round(total));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const two = (n: number) => String(n).padStart(2, "0");
    return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
  }
</script>

<div class="poster" aria-hidden="true">
  {#if src && !failed}
    <img {src} alt="" loading="lazy" decoding="async" draggable="false" onerror={() => (failed = true)} />
  {:else}
    <LineIcon name={ICONS[kind ?? "generic"] ?? "document"} size={24} />
  {/if}
  {#if durationSeconds && durationSeconds > 0}
    <span class="duration">{duration(durationSeconds)}</span>
  {/if}
</div>

<style>
  .poster {
    position: relative;
    display: grid;
    place-items: center;
    flex-shrink: 0;
    align-self: flex-start;
    width: 112px;
    aspect-ratio: 16 / 9;
    border-radius: var(--radius-sm);
    overflow: hidden;
    background: var(--accent-soft);
    color: var(--accent-hi);
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .duration {
    position: absolute;
    inset-inline-end: 0;
    inset-block-end: 0;
    padding: 1px 5px;
    background: var(--text);
    color: var(--bg);
    font-size: var(--text-xs);
    line-height: 16px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  @container downloads (max-width: 560px) {
    .poster {
      width: 72px;
    }

    .duration {
      display: none;
    }
  }
</style>
