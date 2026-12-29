<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  type SearchResult = {
    id: string;
    title: string;
    author: string;
    duration: number | null;
    thumbnail_url: string | null;
    url: string;
    platform: string;
  };

  let { results = [], onSelect } = $props();

  function formatDuration(seconds: number | null): string {
    if (seconds === null) return "";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }
</script>

<ul class="results">
  {#each results as result (result.id)}
    <li>
      <button type="button" onclick={() => onSelect(result)}>
        {#if result.thumbnail_url}
          <img src={result.thumbnail_url} alt="" loading="lazy" />
        {:else}
          <span class="blank"><LineIcon name="video" size={20} /></span>
        {/if}
        <span class="title">{result.title}</span>
        <span class="author">{result.author}</span>
        {#if result.duration !== null}<span class="duration">{formatDuration(result.duration)}</span>{/if}
      </button>
    </li>
  {/each}
</ul>

<style>
  .results {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li + li {
    border-top: var(--hairline) solid var(--separator);
  }

  button {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr) auto;
    grid-template-rows: auto auto;
    align-content: center;
    gap: 2px var(--space-4);
    width: 100%;
    padding: var(--space-3) 0;
    border: none;
    border-radius: 0;
    background: none;
    color: var(--text);
    text-align: start;
    cursor: pointer;
  }

  img,
  .blank {
    grid-row: 1 / -1;
    width: 96px;
    height: 54px;
    border-radius: var(--radius-sm);
    object-fit: cover;
  }

  .blank {
    display: grid;
    place-items: center;
    background: var(--fill-1);
    color: var(--text-dim);
  }

  .title,
  .author {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .title {
    align-self: end;
    font-size: var(--text-md);
    font-weight: 600;
  }

  .author {
    grid-column: 2;
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .duration {
    grid-area: 1 / 3 / -1 / 4;
    align-self: center;
    font-size: var(--text-base);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  button:hover .title {
    color: var(--accent-hi);
  }

  button:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 2px;
  }
</style>
