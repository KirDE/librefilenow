<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { getToasts, dismissToast, type ToastType } from "$lib/stores/toast-store.svelte";
  import { t } from "$lib/i18n";

  let toasts = $derived(getToasts());

</script>

{#if toasts.length > 0}
  <div class="stack" aria-live="polite" aria-atomic="false">
    {#each toasts as toast (toast.id)}
      <div
        class="toast"
        data-type={toast.type}
        class:closing={toast.closing}
        role={toast.type === "error" ? "alert" : "status"}
        aria-live={toast.type === "error" ? "assertive" : "polite"}
      >
        <span class="message">{toast.message}</span>
        <button type="button" onclick={() => dismissToast(toast.id)} aria-label={$t("common.close") as string}>
          <LineIcon name="close" size={16} />
        </button>
      </div>
    {/each}
  </div>
{/if}

<style>
  /* Ink on paper reversed, with a bar that says what kind of news it is. */
  .stack {
    position: fixed;
    inset-block-start: calc(var(--titlebar-height, 48px) + var(--space-2));
    inset-inline-end: var(--space-5);
    z-index: 9999;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: var(--space-2);
    max-width: min(400px, calc(100vw - 2 * var(--space-4)));
    pointer-events: none;
  }

  .toast {
    --mark: var(--accent);
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
    border-inline-start: 6px solid var(--mark);
    border-radius: 0;
    background: var(--text);
    color: var(--bg);
    pointer-events: auto;
    animation: toast-in var(--duration-slow) var(--ease-out);
  }

  .toast[data-type="error"] {
    --mark: var(--cta);
  }

  .toast[data-type="success"] {
    --mark: var(--success);
  }

  .toast.closing {
    animation: toast-out var(--duration-base) var(--ease-out) forwards;
  }

  @keyframes toast-in {
    from {
      opacity: 0;
      transform: translateY(-10px);
    }
  }

  @keyframes toast-out {
    to {
      opacity: 0;
      transform: translateY(-6px);
    }
  }

  .message {
    flex: 1;
    min-width: 0;
    padding-block: 4px;
    font-size: var(--text-base);
    line-height: var(--leading-base);
    font-weight: 500;
    overflow-wrap: anywhere;
  }

  button {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 28px;
    height: 28px;
    padding: 0;
    border: none;
    border-radius: var(--radius-sm);
    background: none;
    color: inherit;
    cursor: pointer;
  }

  button:hover {
    background: color-mix(in srgb, var(--bg) 16%, transparent);
  }

  button:focus-visible {
    outline: 2px solid var(--bg);
    outline-offset: -2px;
  }

  @media (max-width: 620px) {
    .stack {
      inset-inline: var(--space-4);
      align-items: stretch;
      max-width: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .toast {
      animation: none;
    }
  }
</style>
