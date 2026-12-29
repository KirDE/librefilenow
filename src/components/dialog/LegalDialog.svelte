<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { t } from "$lib/i18n";
  import { getSettings, loadSettings } from "$lib/stores/settings-store.svelte";
  import DialogContainer from "./DialogContainer.svelte";

  const settings = $derived(getSettings());
  let isOpen = $state(false);
  let busy = $state(false);

  $effect(() => {
    if (!settings) return;
    if (settings.onboarding_completed && !settings.legal_acknowledged) {
      isOpen = true;
    }
  });

  async function acknowledge() {
    if (busy) return;
    busy = true;
    try {
      await invoke("mark_legal_acknowledged");
      await loadSettings();
      isOpen = false;
    } catch (_) {
      isOpen = false;
    } finally {
      busy = false;
    }
  }
</script>

<DialogContainer bind:isOpen onClose={() => { if (!settings?.legal_acknowledged) acknowledge(); }} titleId="legal-dialog-title">
  <header class="sheet-head">
    <h2 id="legal-dialog-title" class="sheet-title">{$t("legal.title")}</h2>
  </header>
  <div class="sheet-body">
    <p>{$t("legal.body_paragraph_1")}</p>
    <p>{$t("legal.body_paragraph_2")}</p>
    <ul class="sheet-list">
      <li>{$t("legal.rule_copyright")}</li>
      <li>{$t("legal.rule_tos")}</li>
      <li>{$t("legal.rule_personal_use")}</li>
    </ul>
  </div>
  <footer class="sheet-foot">
    <button type="button" class="btn btn-primary btn-lg" onclick={acknowledge} disabled={busy}>{$t("legal.acknowledge")}</button>
  </footer>
</DialogContainer>

<style>
  li {
    padding-block: var(--space-2);
    font-size: var(--text-base);
    line-height: var(--leading-base);
  }
</style>
