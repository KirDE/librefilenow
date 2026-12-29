<script lang="ts">
  import { PLATFORM_GLYPHS, UNKNOWN_GLYPH } from "$lib/icons/platform-glyphs";

  let { platform, size = 18 }: { platform: string; size?: number } = $props();

  let shapes = $derived(PLATFORM_GLYPHS[platform] ?? UNKNOWN_GLYPH);
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {#each shapes as shape}
    <path d={shape.d} fill={shape.fill ? "currentColor" : "none"} stroke={shape.fill ? "none" : "currentColor"} />
  {/each}
</svg>

<style>
  svg {
    flex-shrink: 0;
    pointer-events: none;
  }
</style>
