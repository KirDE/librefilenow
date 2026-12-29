<script lang="ts">
  import { t } from "$lib/i18n";
  import { formatBytes } from "$lib/download-format";
  import DialogContainer from "$components/dialog/DialogContainer.svelte";

  export type LeftoverFile = { path: string; name: string; size_bytes: number };

  let {
    open = $bindable(false),
    files = [],
    onRemove,
  }: {
    open?: boolean;
    files: LeftoverFile[];
    onRemove?: (deletePartials: boolean) => void;
  } = $props();

  let total = $derived(files.reduce((sum, f) => sum + f.size_bytes, 0));

  function finish(deletePartials: boolean) {
    open = false;
    onRemove?.(deletePartials);
  }

  function cancel() {
    open = false;
  }
</script>

<DialogContainer bind:isOpen={open} titleId="leftovers-dialog-title" onClose={cancel}>
  <header class="sheet-head">
    <h2 id="leftovers-dialog-title" class="sheet-title">{$t("downloads.leftovers_title")}</h2>
  </header>
  <div class="sheet-body">
    <p>{$t("downloads.leftovers_body", { count: files.length, size: formatBytes(total) })}</p>
    <ul class="sheet-list">
      {#each files as file (file.path)}
        <li title={file.path}>
          <span class="name" dir="ltr">{file.name}</span>
          <span>{formatBytes(file.size_bytes)}</span>
        </li>
      {/each}
    </ul>
  </div>
  <footer class="sheet-foot">
    <button type="button" class="btn btn-lg" onclick={cancel}>{$t("common.cancel")}</button>
    <button type="button" class="btn btn-lg" onclick={() => finish(false)}>{$t("downloads.leftovers_keep")}</button>
    <button type="button" class="btn btn-lg btn-destructive" onclick={() => finish(true)}>{$t("downloads.leftovers_delete")}</button>
  </footer>
</DialogContainer>

<style>
  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    min-height: 32px;
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
  }

  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--font-mono);
  }
</style>
