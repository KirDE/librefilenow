<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { toBody } from "$lib/to-body";
  import { t } from "$lib/i18n";

  type Props = {
    open: boolean;
    onSubmit: (content: string, sourceUrl: string, alias: string) => void;
    onClose: () => void;
  };

  let { open, onSubmit, onClose }: Props = $props();

  let content = $state("");
  let sourceUrl = $state("");
  let alias = $state("");
  let busy = $state(false);

  function submit() {
    if (!content.trim()) return;
    busy = true;
    onSubmit(content, sourceUrl.trim(), alias.trim());
  }

  function reset() {
    content = "";
    sourceUrl = "";
    alias = "";
    busy = false;
  }

  $effect(() => {
    if (!open) reset();
  });
</script>

{#if open}
  <div
    class="cookie-overlay"
    use:toBody
    onclick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    onkeydown={(e) => { if (e.key === "Escape") onClose(); }}
    role="presentation"
  >
    <div class="sheet cookie-sheet" role="dialog" aria-modal="true" aria-label={$t("settings.cookies.paste_modal_title") as string}>
      <header class="sheet-head">
        <h2 class="sheet-title">{$t("settings.cookies.paste_modal_title")}</h2>
        <button type="button" class="btn btn-icon btn-sm" onclick={onClose} aria-label={$t("settings.cookies.modal_close") as string}><LineIcon name="close" size={16} /></button>
      </header>

      <div class="sheet-body body">
        <p>{$t("settings.cookies.paste_modal_subtitle")}</p>
        <label class="link-field">
          <span>{$t("settings.cookies.paste_field_content")}</span>
          <textarea class="input" bind:value={content} rows="10" placeholder={$t("settings.cookies.paste_content_placeholder") as string} spellcheck="false"></textarea>
        </label>

        <label class="link-field">
          <span>{$t("settings.cookies.paste_field_source")}</span>
          <input type="url" class="input" bind:value={sourceUrl} placeholder={$t("settings.cookies.paste_source_placeholder") as string} />
        </label>

        <label class="link-field">
          <span>{$t("settings.cookies.paste_field_alias")}</span>
          <input type="text" class="input" bind:value={alias} placeholder={$t("settings.cookies.paste_alias_placeholder") as string} />
        </label>
      </div>

      <footer class="sheet-foot">
        <button type="button" class="btn" onclick={onClose}>{$t("settings.cookies.paste_cancel")}</button>
        <button type="button" class="btn btn-primary" onclick={submit} disabled={!content.trim() || busy}>
          {busy ? $t("settings.cookies.paste_importing") : $t("settings.cookies.paste_submit")}
        </button>
      </footer>
    </div>
  </div>
{/if}

<style>
  .cookie-sheet {
    display: flex;
    flex-direction: column;
    width: min(560px, 100%);
    max-height: min(80vh, 100%);
  }

  .body {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    overflow-y: auto;
  }

  .body p {
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-sm);
    line-height: 1.5;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    font-size: var(--text-base);
    font-weight: 600;
  }

  textarea.input {
    height: auto;
    min-height: 160px;
    padding-block: var(--space-2);
    font-family: var(--font-mono);
    resize: vertical;
  }
</style>
