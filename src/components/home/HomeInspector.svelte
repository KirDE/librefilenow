<script lang="ts">
  import type { Snippet } from "svelte";

  let { open = false, title, children }: { open?: boolean; title: string; children: Snippet } = $props();
</script>

{#if open}
  <section class="panel" aria-label={title}>
    {@render children()}
  </section>
{/if}

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    width: 100%;
    animation: panel-in var(--duration-slow) var(--ease-out);
  }

  @keyframes panel-in {
    from {
      opacity: 0;
      transform: translateY(14px);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .panel {
      animation: none;
    }
  }
</style>
