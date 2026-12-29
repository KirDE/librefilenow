<script lang="ts">
  /**
   * A miniature of the app drawn with the theme's own tokens. The wrapper sets
   * `data-theme`, so app.css resolves every colour exactly as it does for the
   * real window and a preview can never drift from the theme it shows.
   */
  let { theme }: { theme: string } = $props();

  // A small halftone arrow: [column, row, radius], the same mark Home prints.
  const DOTS: [number, number, number][] = [
    [2, 0, 2.6], [2, 1, 2.6], [2, 2, 2.6], [2, 3, 2.6], [2, 4, 2.6], [2, 5, 2.4],
    [1, 4, 2.2], [3, 4, 2.2], [0, 3, 1.8], [4, 3, 1.8],
    [0, 0, 0.7], [1, 1, 0.8], [3, 1, 0.8], [4, 0, 0.7], [1, 2, 0.9], [3, 2, 0.9], [0, 5, 0.7], [4, 5, 0.7],
  ];
</script>

<span class="mini" data-theme={theme} aria-hidden="true">
  <span class="mini-rail">
    <i></i>
    <i class="on"></i>
    <i></i>
  </span>
  <span class="mini-sheet">
    <span class="mini-title">Aa</span>
    <span class="mini-line"></span>
    <span class="mini-line short"></span>
    <span class="mini-progress"><i></i></span>
    <span class="mini-action"></span>
  </span>
  <svg class="mini-dots" viewBox="0 0 30 36">
    {#each DOTS as [column, row, radius]}
      <circle cx={3 + column * 6} cy={3 + row * 6} r={radius} class:hot={row > 3} />
    {/each}
  </svg>
</span>

<style>
  .mini {
    position: relative;
    display: flex;
    width: 100%;
    aspect-ratio: 16 / 10;
    overflow: hidden;
    border-radius: var(--radius-sm);
    background: var(--sidebar-bg);
    color: var(--text);
    text-align: start;
  }

  .mini-rail {
    display: flex;
    flex-direction: column;
    gap: 5px;
    width: 22%;
    padding-block-start: 14%;
  }

  .mini-rail i {
    height: 9px;
    margin-inline-start: 5px;
    border-start-start-radius: 2px;
    border-end-start-radius: 2px;
    position: relative;
  }

  .mini-rail i::after {
    content: "";
    position: absolute;
    inset-block: 3px;
    inset-inline: 4px 6px;
    background: var(--text-dim);
  }

  .mini-rail i.on {
    background: var(--pane);
  }

  .mini-rail i.on::after {
    background: var(--accent-hi);
  }

  .mini-sheet {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 9px 10px;
    background: var(--pane);
  }

  .mini-title {
    font-family: var(--font-display);
    font-size: var(--text-lg);
    line-height: 1;
    font-weight: 750;
    letter-spacing: var(--track-tight);
    margin-block-end: 2px;
  }

  .mini-line {
    height: 3px;
    width: 46%;
    background: var(--text-muted);
  }

  .mini-line.short {
    width: 30%;
    background: var(--text-dim);
  }

  .mini-progress {
    height: 3px;
    width: 46%;
    margin-block-start: 2px;
    background: var(--fill-3);
  }

  .mini-progress i {
    display: block;
    height: 100%;
    width: 64%;
    background: var(--progress);
  }

  .mini-action {
    width: 24px;
    height: 9px;
    margin-block-start: auto;
    border-radius: 2px;
    background: var(--cta);
  }

  .mini-dots {
    position: absolute;
    inset-block: 14%;
    inset-inline-end: 8%;
    height: 72%;
    fill: var(--ink-structure);
  }

  .mini-dots .hot {
    fill: var(--ink-action);
  }
</style>
