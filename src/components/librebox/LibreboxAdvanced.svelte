<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { open } from "@tauri-apps/plugin-dialog";
  import { t } from "$lib/i18n";
  import { getSettings } from "$lib/stores/settings-store.svelte";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import { validateYtdlpArgs } from "$lib/utils/ytdlp-args";

  type Template = {
    id: string;
    name: string;
    args: string[];
    created_at_ms: number;
    updated_at_ms: number;
  };

  let url = $state("");
  let argsText = $state("");
  let templates = $state<Template[]>([]);
  let saveName = $state("");
  let savingTpl = $state(false);
  let submitting = $state(false);
  let selectedTemplateId = $state<string | null>(null);

  onMount(() => {
    void refreshTemplates();
  });

  async function refreshTemplates() {
    try {
      templates = await invoke<Template[]>("yt_templates_list");
    } catch (e) {
      console.warn("[advanced-librebox] list failed:", e);
    }
  }

  function parseArgs(text: string): string[] {
    const result: string[] = [];
    let current = "";
    let quote: '"' | "'" | null = null;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quote) {
        if (ch === quote) {
          quote = null;
        } else if (ch === "\\" && i + 1 < text.length) {
          current += text[++i];
        } else {
          current += ch;
        }
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch as '"' | "'";
        continue;
      }
      if (/\s/.test(ch)) {
        if (current.length > 0) {
          result.push(current);
          current = "";
        }
        continue;
      }
      current += ch;
    }
    if (current.length > 0) result.push(current);
    return result;
  }

  function applyTemplate(tpl: Template) {
    selectedTemplateId = tpl.id;
    saveName = tpl.name;
    argsText = tpl.args
      .map(a => (/\s/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a))
      .join(" ");
  }

  async function saveTemplate() {
    if (!saveName.trim()) {
      showToast("error", $t("librebox.adv.template_name_required"));
      return;
    }
    savingTpl = true;
    try {
      const args = parseArgs(argsText);
      const tpl = await invoke<Template>("yt_templates_save", {
        request: {
          id: selectedTemplateId,
          name: saveName.trim(),
          args,
        },
      });
      selectedTemplateId = tpl.id;
      await refreshTemplates();
      showToast("success", $t("librebox.adv.template_saved"));
    } catch (e) {
      showToast("error", String(e));
    } finally {
      savingTpl = false;
    }
  }

  async function deleteTemplate(tpl: Template) {
    try {
      await invoke("yt_templates_delete", { request: { id: tpl.id } });
      if (selectedTemplateId === tpl.id) {
        selectedTemplateId = null;
        saveName = "";
      }
      await refreshTemplates();
    } catch (e) {
      showToast("error", String(e));
    }
  }

  function newTemplate() {
    selectedTemplateId = null;
    saveName = "";
    argsText = "";
  }

  async function runDownload() {
    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      showToast("error", $t("librebox.adv.url_required"));
      return;
    }
    const settings = getSettings();
    let outputDir = settings?.download.default_output_dir ?? "";
    if (!outputDir || settings?.download.always_ask_path) {
      const picked = await open({
        directory: true,
        title: $t("settings.download.default_output_dir"),
      });
      if (!picked) return;
      outputDir = picked as string;
    }
    const parsedArgs = parseArgs(argsText);
    const check = validateYtdlpArgs(parsedArgs);
    if (!check.valid) {
      showToast("error", `Security error: disallowed argument "${check.disallowed}"`);
      return;
    }

    submitting = true;
    try {
      await invoke("download_with_custom_args", {
        url: trimmedUrl,
        outputDir,
        customArgs: parsedArgs,
        cookieSlug: null,
      });
      showToast("success", $t("librebox.adv.queued"));
      url = "";
    } catch (e) {
      showToast("error", String(e));
    } finally {
      submitting = false;
    }
  }
</script>

<div class="advanced">
  <div class="field">
    <label class="field-label" for="adv-url">{$t("librebox.adv.url_label")}</label>
    <input id="adv-url" class="input input-lg mono" type="text" placeholder={$t("librebox.adv.url_placeholder")} bind:value={url} spellcheck="false" />
  </div>

  <div class="field">
    <label class="field-label" for="adv-args">{$t("librebox.adv.args_label")}</label>
    <textarea id="adv-args" class="input mono" placeholder={$t("librebox.adv.args_placeholder")} bind:value={argsText} spellcheck="false" rows="4"></textarea>
    <span class="field-hint">{$t("librebox.adv.args_hint")}</span>
  </div>

  <button type="button" class="btn btn-primary btn-xl run" onclick={runDownload} disabled={submitting || !url.trim()}>
    {submitting ? $t("librebox.adv.queuing") : $t("librebox.adv.run")}
  </button>

  <section>
    <header>
      <h2>{$t("librebox.adv.templates_title")}</h2>
      <button type="button" class="btn" onclick={newTemplate}>{$t("librebox.adv.template_new")}</button>
    </header>
    <div class="save">
      <input class="input" type="text" placeholder={$t("librebox.adv.template_name_placeholder")} aria-label={$t("librebox.adv.template_name_placeholder") as string} bind:value={saveName} />
      <button type="button" class="btn" onclick={saveTemplate} disabled={savingTpl}>
        {selectedTemplateId ? $t("librebox.adv.template_update") : $t("librebox.adv.template_save")}
      </button>
    </div>
    {#if templates.length > 0}
      <ul>
        {#each templates as tpl (tpl.id)}
          <li>
            <button type="button" class="pick" aria-pressed={selectedTemplateId === tpl.id} onclick={() => applyTemplate(tpl)}>
              <span>{tpl.name}</span>
              <span class="flags">{tpl.args.length} {$t("librebox.adv.template_flags")}</span>
            </button>
            <button type="button" class="btn btn-icon" onclick={() => deleteTemplate(tpl)} aria-label={$t("librebox.adv.template_delete")}>
              <LineIcon name="close" size={16} />
            </button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="field-hint">{$t("librebox.adv.templates_empty")}</p>
    {/if}
  </section>
</div>

<style>
  .advanced {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
  }

  .mono {
    font-family: var(--font-mono);
  }

  textarea {
    min-height: 96px;
    resize: vertical;
  }

  .run {
    align-self: flex-start;
  }

  section {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding-block-start: var(--space-4);
    border-top: 3px solid var(--text);
  }

  header,
  .save,
  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  h2 {
    margin: 0;
    font-size: var(--text-xl);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    border-top: var(--hairline) solid var(--separator);
  }

  .pick {
    display: flex;
    flex: 1;
    justify-content: space-between;
    gap: var(--space-4);
    min-height: 44px;
    align-items: center;
    padding: 0;
    border: none;
    background: none;
    color: var(--text);
    font-size: var(--text-md);
    text-align: start;
    cursor: pointer;
  }

  .pick[aria-pressed="true"] {
    font-weight: 650;
  }

  .pick:focus-visible {
    outline: var(--focus-ring);
  }

  .flags {
    font-size: var(--text-base);
    font-weight: 400;
    color: var(--text-muted);
  }
</style>
