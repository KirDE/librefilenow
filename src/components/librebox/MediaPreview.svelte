<script lang="ts">
  import type { MediaPreview } from "$lib/stores/media-preview-store.svelte";

  let { mediaPreview = $bindable(), imageLoading = $bindable(true) } = $props();

  function formatDuration(seconds: number | null): string {
    if (seconds === null) return "";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }
</script>

{#if mediaPreview}
  <div class="preview">
    {#if mediaPreview.thumbnail_url}
      <div class="picture" class:waiting={imageLoading}>
        <img
          class:loaded={!imageLoading}
          src={mediaPreview.thumbnail_url}
          alt=""
          loading="lazy"
          onload={() => { imageLoading = false; }}
          onerror={() => { imageLoading = false; }}
        />
      </div>
    {/if}
    <div class="words">
      <h2 class="preview-title">{mediaPreview.title}</h2>
      <p class="byline">
        {#if mediaPreview.author}<span class="preview-author">{mediaPreview.author}</span>{/if}
        {#if mediaPreview.duration_seconds}<span class="preview-duration">{formatDuration(mediaPreview.duration_seconds)}</span>{/if}
      </p>
    </div>
  </div>
{/if}

<style>
  .preview {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  .picture {
    width: min(100%, 260px);
    aspect-ratio: 16 / 9;
    border-radius: var(--radius-sm);
    overflow: hidden;
  }

  .picture.waiting {
    background: var(--fill-1);
  }

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0;
    transition: opacity var(--duration-slow) var(--ease-out);
  }

  img.loaded {
    opacity: 1;
  }

  .preview-title {
    display: -webkit-box;
    margin: 0;
    overflow: hidden;
    font-size: var(--text-2xl);
    line-height: 1.12;
    font-weight: 750;
    letter-spacing: var(--track-tight);
    text-wrap: balance;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
  }

  .byline {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-4);
    margin: var(--space-2) 0 0;
    font-size: var(--text-md);
    color: var(--text-muted);
  }

  .preview-duration {
    font-variant-numeric: tabular-nums;
  }
</style>
