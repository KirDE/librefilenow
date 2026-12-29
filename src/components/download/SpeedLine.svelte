<script lang="ts">
  /** The last minute of speed, as one thin ink line beside the number. */
  import { getSpeedHistory } from "$lib/stores/download-store.svelte";
  import { speedPath } from "$lib/downloads/speed-line";

  // The history is a plain list, so a new `updatedAt` is what asks for a new line.
  let { id, updatedAt }: { id: number; updatedAt: number } = $props();

  const WIDTH = 40;
  const HEIGHT = 12;
  let path = $derived.by(() => {
    void updatedAt;
    return speedPath(getSpeedHistory(id), WIDTH, HEIGHT);
  });
</script>

{#if path}
  <svg class="speed-line" viewBox="0 -1 {WIDTH} {HEIGHT + 2}" width={WIDTH} height={HEIGHT + 2} aria-hidden="true">
    <path d={path} />
  </svg>
{/if}

<style>
  svg {
    vertical-align: -2px;
    margin-inline-end: 2px;
  }

  path {
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.5;
    stroke-linejoin: round;
  }
</style>
