<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { t } from "$lib/i18n";
  import { open as openDialog } from "@tauri-apps/plugin-dialog";

  type Props = {
    onImportFile: (path: string) => void;
    onImportPaste: () => void;
  };

  let { onImportFile, onImportPaste }: Props = $props();

  let pickerOpen = $state(false);

  async function chooseFile() {
    pickerOpen = false;
    try {
      const selected = await openDialog({
        title: $t("settings.cookies.import_file_dialog_title") as string,
        filters: [
          { name: "Cookies", extensions: ["txt", "json"] },
          { name: "All", extensions: ["*"] },
        ],
        multiple: false,
      });
      if (selected && typeof selected === "string") {
        onImportFile(selected);
      }
    } catch (e) {
      console.warn("[cookies] file picker failed", e);
    }
  }

  function pickPaste() {
    pickerOpen = false;
    onImportPaste();
  }
</script>

<div class="import-menu">
  <button type="button" class="btn btn-primary" aria-haspopup="menu" aria-expanded={pickerOpen} onclick={() => pickerOpen = !pickerOpen}>
    {$t("settings.cookies.import_trigger")}
    <LineIcon name="chevronDown" size={14} />
  </button>
  {#if pickerOpen}
    <div class="popover menu" role="menu">
      <button type="button" class="menu-item" onclick={chooseFile} role="menuitem">
        <span class="item-text">
          <span class="item-title">{$t("settings.cookies.import_file_title")}</span>
          <span class="item-hint">{$t("settings.cookies.import_file_hint")}</span>
        </span>
      </button>
      <button type="button" class="menu-item" onclick={pickPaste} role="menuitem">
        <span class="item-text">
          <span class="item-title">{$t("settings.cookies.import_paste_title")}</span>
          <span class="item-hint">{$t("settings.cookies.import_paste_hint")}</span>
        </span>
      </button>
    </div>
  {/if}
</div>

<svelte:window onclick={(e) => {
  if (pickerOpen && !(e.target as HTMLElement)?.closest(".import-menu")) {
    pickerOpen = false;
  }
}} />

<style>
  .import-menu {
    position: relative;
    display: inline-block;
  }

  .menu {
    position: absolute;
    inset-inline-end: 0;
    top: calc(100% + 4px);
    z-index: 50;
    width: 260px;
  }

  .menu .menu-item {
    height: auto;
    padding-block: var(--space-2);
  }

  .item-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    text-align: start;
    white-space: normal;
  }

  .item-title {
    font-weight: 600;
  }

  .item-hint {
    font-size: var(--text-sm);
    opacity: 0.8;
  }
</style>
