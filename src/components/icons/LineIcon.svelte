<script lang="ts">
  import { LINE_ICONS, type LineIconName } from "$lib/icons/line-icons";

  let {
    name,
    size = 18,
    strokeWidth = 1.6,
  }: { name: LineIconName; size?: number; strokeWidth?: number } = $props();
</script>

<svg
  class="line-icon"
  viewBox="0 0 24 24"
  width={size}
  height={size}
  fill="none"
  stroke="currentColor"
  stroke-width={strokeWidth}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={LINE_ICONS[name]} />
</svg>

<style>
  .line-icon {
    flex-shrink: 0;
    display: block;
  }
</style>
