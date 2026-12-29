<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { t } from "$lib/i18n";

  type Account = {
    slug: string;
    alias: string;
    captured_at_ms: number;
    cookie_count: number;
    last_used_at_ms: number | null;
  };

  let {
    accounts = [] as Account[],
    selectedSlug = $bindable<string | null>(null),
    onChange = undefined as ((slug: string) => void) | undefined,
  } = $props();

  let open = $state(false);

  let selectedLabel = $derived.by(() => {
    if (!accounts.length) return null;
    const slug = selectedSlug ?? accounts[0]?.slug;
    const acc = accounts.find(a => a.slug === slug);
    return acc?.alias ?? slug;
  });

  function pick(slug: string) {
    selectedSlug = slug;
    open = false;
    onChange?.(slug);
  }
</script>

{#if accounts.length > 1}
  <div class="field">
  <span class="field-label">{$t('librebox.cookie_account')}</span>
  <div class="picker">
    <button
      type="button"
      class="trigger"
      onclick={() => { open = !open; }}
      aria-haspopup="listbox"
      aria-expanded={open}
    >
      <LineIcon name="cookie" size={16} />
      <span class="value">{selectedLabel}</span>
      <LineIcon name="chevronDown" size={16} />
    </button>

    {#if open}
      <ul class="popover options" role="listbox">
        {#each accounts as acc (acc.slug)}
          <li>
            <button
              type="button"
              class="option"
              class:active={(selectedSlug ?? accounts[0]?.slug) === acc.slug}
              role="option"
              aria-selected={(selectedSlug ?? accounts[0]?.slug) === acc.slug}
              onclick={() => pick(acc.slug)}
            >
              <span class="alias">{acc.alias}</span>
              <span class="meta">
                {acc.cookie_count} {$t('librebox.cookie_account_cookies')}
              </span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
  </div>
{/if}

<style>
  .picker {
    position: relative;
  }

  .trigger {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    min-height: 36px;
    padding: 0 var(--space-3);
    border: 1px solid var(--input-border);
    border-radius: var(--radius-sm);
    background: none;
    color: var(--text);
    font-size: var(--text-base);
    text-align: start;
    cursor: pointer;
  }

  .trigger:hover {
    background: var(--fill-1);
  }

  .trigger:focus-visible,
  .option:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 1px;
  }

  .value,
  .meta {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .value {
    flex: 1;
  }

  .options {
    position: absolute;
    inset-inline: 0;
    inset-block-start: calc(100% + 4px);
    z-index: 30;
    max-height: 250px;
    margin: 0;
    overflow-y: auto;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
  }

  .option {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: flex-start;
    min-width: 0;
    min-height: 40px;
    justify-content: center;
    padding: var(--space-1) var(--space-3);
    border: none;
    border-radius: var(--radius-sm);
    background: none;
    color: var(--text);
    font-size: var(--text-base);
    text-align: start;
    cursor: pointer;
  }

  .option:hover {
    background: var(--fill-1);
  }

  .option.active {
    background: var(--accent-soft);
  }

  .meta {
    max-width: 100%;
    font-size: var(--text-sm);
    color: var(--text-muted);
  }
</style>
