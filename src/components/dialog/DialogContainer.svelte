<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    isOpen = $bindable(false),
    titleId = "dialog-title",
    onClose,
    children,
  }: {
    isOpen?: boolean;
    titleId?: string;
    onClose?: () => void;
    /** Receives a function that closes the dialog the same way Escape does. */
    children?: Snippet<[close: () => void]>;
  } = $props();

  let dialogEl = $state<HTMLDialogElement | null>(null);
  let previousFocusEl = $state<HTMLElement | null>(null);
  let closing = $state(false);

  $effect(() => {
    if (!dialogEl) return;
    if (isOpen && !dialogEl.open) {
      previousFocusEl = document.activeElement as HTMLElement;
      dialogEl.showModal();
    } else if (!isOpen && dialogEl.open && !closing) {
      closing = true;
      setTimeout(() => {
        closing = false;
        dialogEl?.close();
        previousFocusEl?.focus();
        previousFocusEl = null;
      }, 150);
    }
  });

  function handleClose() {
    closing = true;
    setTimeout(() => {
      closing = false;
      dialogEl?.close();
      isOpen = false;
      onClose?.();
      previousFocusEl?.focus();
      previousFocusEl = null;
    }, 150);
  }

  function handleBackdropClick(e: MouseEvent) {
    if (e.target === dialogEl) {
      handleClose();
    }
  }
</script>

<dialog
  bind:this={dialogEl}
  class="sheet"
  class:closing
  aria-labelledby={titleId}
  aria-modal="true"
  onclick={handleBackdropClick}
  oncancel={(e) => {
    e.preventDefault();
    handleClose();
  }}
>
  <div class="sheet-content">
    {@render children?.(handleClose)}
  </div>
</dialog>
