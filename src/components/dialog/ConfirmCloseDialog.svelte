<script lang="ts">
  import { onMount } from "svelte";
  import { listen } from "@tauri-apps/api/event";
  import { invoke } from "@tauri-apps/api/core";
  import DialogContainer from "./DialogContainer.svelte";
  import { t } from "$lib/i18n";

  let isOpen = $state(false);
  let activeCount = $state(0);

  onMount(() => {
    let unlisten: (() => void) | undefined;
    listen<number>("exit-confirm-required", (event) => {
      activeCount = typeof event.payload === "number" ? event.payload : 0;
      isOpen = true;
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  });

  function cancel() {
    isOpen = false;
  }

  async function confirm() {
    isOpen = false;
    await invoke("force_exit_app");
  }
</script>

<DialogContainer bind:isOpen titleId="confirm-close-title" onClose={cancel}>
  <header class="sheet-head">
    <h2 id="confirm-close-title" class="sheet-title">{$t("confirm_close.title")}</h2>
  </header>
  <div class="sheet-body">
    <p>{$t("confirm_close.message", { values: { count: activeCount } })}</p>
  </div>
  <footer class="sheet-foot">
    <button type="button" class="btn btn-lg" onclick={cancel}>{$t("confirm_close.cancel")}</button>
    <button type="button" class="btn btn-lg btn-destructive" onclick={confirm}>{$t("confirm_close.confirm")}</button>
  </footer>
</DialogContainer>
