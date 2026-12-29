<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { t } from "$lib/i18n";

  let { text, dismissKey }: { text: string; dismissKey: string } = $props();

  let dismissed = $state(false);
  let expanded = $state(false);

  let storageKey = $derived(`hint_dismissed_${dismissKey}`);

  $effect(() => {
    try {
      dismissed = localStorage.getItem(storageKey) === "1";
    } catch {}
  });

  function dismiss() {
    dismissed = true;
    expanded = false;
    try {
      localStorage.setItem(storageKey, "1");
    } catch {}
  }

  function toggle() {
    expanded = !expanded;
  }
</script>

{#if !dismissed}
  <span class="context-hint">
    <button type="button" class="trigger" onclick={toggle} aria-label={$t("common.hint")} aria-expanded={expanded}>
      <LineIcon name="about" size={16} />
    </button>
    {#if expanded}
      <span class="popover note">
        <span class="note-text">{text}</span>
        <button type="button" class="trigger" onclick={dismiss} aria-label={$t("common.close")}>
          <LineIcon name="close" size={14} />
        </button>
      </span>
    {/if}
  </span>
{/if}

<style>
  .context-hint {
    position: relative;
    display: inline-flex;
    vertical-align: middle;
  }

  .trigger {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 28px;
    height: 28px;
    padding: 0;
    border: none;
    border-radius: var(--radius-sm);
    background: none;
    color: var(--text-dim);
    cursor: pointer;
  }

  .trigger:hover {
    background: var(--fill-1);
    color: var(--text);
  }

  .trigger:focus-visible {
    outline: var(--focus-ring);
  }

  .note {
    position: absolute;
    inset-block-start: calc(100% + 4px);
    inset-inline-start: 0;
    z-index: 100;
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
    width: min(280px, 70vw);
    padding: var(--space-3);
  }

  .note-text {
    flex: 1;
    font-size: var(--text-base);
    line-height: var(--leading-base);
    color: var(--text);
  }
</style>
