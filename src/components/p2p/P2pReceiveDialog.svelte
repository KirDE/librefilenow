<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { onMount } from "svelte";
  import { t } from "$lib/i18n";

  let {
    code,
    onAccept,
    onReject,
  }: {
    code: string;
    onAccept: () => void;
    onReject: () => void;
  } = $props();

  let dialogEl: HTMLDialogElement | null = $state(null);
  let acceptBtn: HTMLButtonElement | null = $state(null);

  onMount(() => {
    dialogEl?.showModal();
    acceptBtn?.focus();
  });

  function handleAccept() {
    dialogEl?.close();
    onAccept();
  }

  function handleReject() {
    dialogEl?.close();
    onReject();
  }

  function handleBackdropClick(e: MouseEvent) {
    if (e.target === dialogEl) {
      handleReject();
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog
  bind:this={dialogEl}
  class="sheet"
  aria-labelledby="p2p-receive-title"
  aria-modal="true"
  onclick={handleBackdropClick}
  onkeydown={(e) => { if (e.key === "Escape") handleReject(); }}
>
  <div class="sheet-content">
    <header class="sheet-head">
      <h2 id="p2p-receive-title" class="sheet-title">{$t("p2p.receive_title")}</h2>
      <button type="button" class="btn btn-icon" onclick={handleReject} aria-label={$t("common.close")}>
        <LineIcon name="close" size={18} />
      </button>
    </header>
    <div class="sheet-body">
      <p>{$t("p2p.receive_description")}</p>
      <div class="code">
        <span class="label">{$t("p2p.share_code")}</span>
        <span class="code-value">{code}</span>
      </div>
      <p class="hint">{$t("p2p.searching_hint")}</p>
    </div>
    <footer class="sheet-foot">
      <button type="button" class="btn btn-lg" onclick={handleReject}>{$t("p2p.reject_transfer")}</button>
      <button type="button" class="btn btn-lg btn-primary" onclick={handleAccept} bind:this={acceptBtn}>{$t("p2p.accept_transfer")}</button>
    </footer>
  </div>
</dialog>

<style>
  .code {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding-block: var(--space-4);
    border-block: 3px solid var(--text);
    color: var(--text);
  }

  .code-value {
    padding: 0;
    border: none;
    background: none;
    color: var(--accent-hi);
    font-family: var(--font-mono);
    font-size: var(--text-xl);
    font-weight: 500;
    text-align: start;
    overflow-wrap: anywhere;
  }

  button.code-value {
    cursor: pointer;
  }

  button.code-value:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
  }

  button.code-value:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 4px;
  }

  .label {
    font-size: var(--text-base);
    font-weight: 600;
  }

  .hint {
    font-size: var(--text-base);
    color: var(--text-muted);
  }
</style>
