<script lang="ts">
  import { t } from "$lib/i18n";
  import ThemePreview from "./ThemePreview.svelte";
  import { radioKeys } from "$lib/a11y/keys";
  import { THEMES, type ThemeOption } from "$lib/style/themes";

  let { value, onSelect }: { value: string; onSelect: (theme: string) => void } = $props();

  // One tab stop: the current theme, or the first one if the saved theme is unknown.
  let stop = $derived(THEMES.some((theme) => theme.id === value) ? value : THEMES[0].id);
  let name = (theme: ThemeOption) => (theme.labelKey ? ($t(theme.labelKey) as string) : theme.label);
</script>

<div class="gallery" role="radiogroup" use:radioKeys aria-label={$t("settings.appearance.theme") as string}>
  {#each THEMES as theme (theme.id)}
    <button
      type="button"
      class="option"
      role="radio"
      aria-checked={value === theme.id}
      tabindex={theme.id === stop ? 0 : -1}
      onclick={() => onSelect(theme.id)}
    >
      <span class="frame">
        {#if theme.id === "system"}
          <span class="half"><ThemePreview theme="light" /></span>
          <span class="half end"><ThemePreview theme="dark" /></span>
        {:else}
          <ThemePreview theme={theme.id} />
        {/if}
      </span>
      <span class="name">{name(theme)}</span>
    </button>
  {/each}
</div>

<style>
  .gallery {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: var(--space-4) var(--space-3);
    padding: var(--space-3) 0 var(--space-4);
  }

  .option {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: 0;
    border: none;
    background: none;
    color: var(--text-muted);
    font-size: var(--text-base);
    text-align: start;
    cursor: pointer;
  }

  .frame {
    position: relative;
    display: block;
    border-radius: var(--radius-sm);
    box-shadow: 0 0 0 var(--hairline) var(--border-hi);
    overflow: hidden;
  }

  .half {
    display: block;
  }

  .half.end {
    position: absolute;
    inset: 0;
    clip-path: polygon(58% 0, 100% 0, 100% 100%, 42% 100%);
  }

  .option:focus-visible {
    outline: none;
  }

  .option:focus-visible .frame {
    outline: var(--focus-ring);
    outline-offset: 5px;
  }

  @media (hover: hover) {
    .option:hover .frame {
      box-shadow: 0 0 0 1px var(--text-muted);
    }

    .option:hover {
      color: var(--text);
    }
  }

  .option[aria-checked="true"] {
    color: var(--text);
    font-weight: 650;
  }

  .option[aria-checked="true"] .frame {
    box-shadow: 0 0 0 2px var(--pane-bg), 0 0 0 4px var(--accent);
  }
</style>
