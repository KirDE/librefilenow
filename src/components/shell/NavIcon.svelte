<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { isLineIcon } from "$lib/icons/line-icons";

  let {
    icon,
    iconSvg,
    size = 20,
  }: { icon: string; iconSvg?: string; size?: number } = $props();

  // Plugins ship a single `d` string for a 24×24 grid.
  let pluginPaths = $derived(
    iconSvg ? iconSvg.split(" M").map((d, i) => (i === 0 ? d : "M" + d)) : [],
  );
</script>

{#if pluginPaths.length > 0}
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {#each pluginPaths as d}
      <path {d} />
    {/each}
  </svg>
{:else}
  <LineIcon name={isLineIcon(icon) ? icon : "plugin"} {size} />
{/if}

<style>
  svg {
    flex-shrink: 0;
  }
</style>
