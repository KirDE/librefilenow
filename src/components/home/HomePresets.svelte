<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { t } from "$lib/i18n";
  import { allPresets, findPreset, sameChoice, type Choice, type Preset, type PresetState } from "$lib/home/presets";

  let {
    presets,
    choice,
    onPick,
    onSave,
    onRemove,
  }: {
    presets: PresetState;
    choice: Choice;
    onPick: (choice: Choice) => void;
    onSave: (choice: Choice) => void;
    onRemove: (choice: Choice) => void;
  } = $props();

  let known = $derived(findPreset(presets, choice));

  function label(c: Choice): string {
    if (c.mode === "audio") return $t("home.preset_audio") as string;
    if (c.mode === "auto" && c.quality === "best") return $t("home.preset_best") as string;
    const key = `librebox.quality_${c.quality}`;
    const quality = $t(key) as string;
    const name = quality === key ? c.quality : quality;
    return c.mode === "mute" ? ($t("home.preset_mute", { quality: name }) as string) : name;
  }

  const describe = (p: Preset) => label(p);
</script>

<div class="presets" role="group" aria-label={$t("home.presets_label") as string}>
  {#each allPresets(presets) as preset (preset.id)}
    {@const on = sameChoice(preset, choice)}
    <span class="item" class:on>
      <button type="button" class="pick" aria-pressed={on} onclick={() => onPick(preset)}>{describe(preset)}</button>
      {#if !preset.builtin}
        <button
          type="button"
          class="remove"
          onclick={() => onRemove(preset)}
          aria-label={$t("home.preset_remove", { name: describe(preset) }) as string}
          title={$t("home.preset_remove", { name: describe(preset) }) as string}
        >
          <LineIcon name="close" size={14} />
        </button>
      {/if}
    </span>
  {/each}
  {#if !known}
    <span class="item on"><span class="pick current">{label(choice)}</span></span>
    <button type="button" class="save" onclick={() => onSave(choice)}>{$t("home.preset_save")}</button>
  {/if}
</div>

<style>
  .presets {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) 0;
    /* The hit areas reach past the words; the words stay on the column. */
    margin-inline-start: calc(-1 * var(--space-2));
  }

  .item {
    display: inline-flex;
    align-items: center;
    position: relative;
  }

  .item.on::after {
    content: "";
    position: absolute;
    inset-block-end: 0;
    inset-inline: var(--space-2);
    height: 2px;
    background: var(--cta);
  }

  .pick,
  .save {
    display: inline-flex;
    align-items: center;
    min-height: 36px;
    padding: 0 var(--space-2);
    border: none;
    border-radius: 0;
    background: var(--bg);
    color: var(--text-muted);
    font-size: var(--text-md);
    font-weight: 500;
    cursor: pointer;
  }

  .item.on .pick {
    color: var(--text);
    font-weight: 650;
  }

  .pick.current {
    cursor: default;
  }

  .save {
    color: var(--accent-hi);
  }

  .pick:hover,
  .save:hover {
    color: var(--text);
  }

  .remove {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: none;
    border-radius: var(--radius-sm);
    background: none;
    color: var(--text-dim);
    cursor: pointer;
  }

  .remove:hover {
    background: var(--fill-2);
    color: var(--text);
  }

  .pick:focus-visible,
  .save:focus-visible,
  .remove:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 3px;
  }
</style>
