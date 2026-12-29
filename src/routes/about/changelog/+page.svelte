<script lang="ts">
  import { onMount } from "svelte";
  import { t } from "$lib/i18n";
  import {
    getChangelogBody,
    getCurrentVersion,
    fetchChangelog,
  } from "$lib/stores/changelog-store.svelte";

  let body = $derived(getChangelogBody());
  let version = $derived(getCurrentVersion());
  let loading = $state(true);

  onMount(async () => {
    await fetchChangelog();
    loading = false;
  });

  function renderMarkdown(md: string): string {
    const out: string[] = [];
    let inFence = false;
    let fenceLines: string[] = [];
    for (const line of md.split("\n")) {
      if (line.trim().startsWith("```")) {
        if (inFence) {
          out.push(`<pre><code>${escapeHtml(fenceLines.join("\n"))}</code></pre>`);
          fenceLines = [];
        }
        inFence = !inFence;
        continue;
      }
      if (inFence) {
        fenceLines.push(line);
        continue;
      }
      if (/^\s*(---|\*\*\*|___)\s*$/.test(line)) {
        out.push("<hr />");
      } else if (line.startsWith("### ")) {
        out.push(`<h4>${escapeHtml(line.slice(4))}</h4>`);
      } else if (line.startsWith("## ")) {
        out.push(`<h3>${escapeHtml(line.slice(3))}</h3>`);
      } else if (line.startsWith("# ")) {
        out.push(`<h2>${escapeHtml(line.slice(2))}</h2>`);
      } else if (line.startsWith("- ") || line.startsWith("* ")) {
        out.push(`<li>${formatInline(line.slice(2))}</li>`);
      } else if (line.trim() === "") {
        out.push("<br />");
      } else {
        out.push(`<p>${formatInline(line)}</p>`);
      }
    }
    if (inFence && fenceLines.length) {
      out.push(`<pre><code>${escapeHtml(fenceLines.join("\n"))}</code></pre>`);
    }
    return out.join("");
  }

  function escapeHtml(str: string): string {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatInline(str: string): string {
    let result = escapeHtml(str);
    result = result.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    result = result.replace(/`(.+?)`/g, "<code>$1</code>");
    result = result.replace(
      /\[(.+?)\]\((.+?)\)/g,
      '<a href="$2" target="_blank" rel="noopener">$1</a>'
    );
    return result;
  }
</script>

<h1>{$t("about.card_changelog_title")}</h1>
{#if version}<p class="version">{$t("about.version")} {version}</p>{/if}

{#if loading}
  <span class="spinner" role="status" aria-label={$t("downloads.history_loading")}></span>
{:else if body}
  <div class="notes">{@html renderMarkdown(body)}</div>
{:else}
  <p class="version">{$t("changelog.empty")}</p>
{/if}

<style>
  .version {
    margin: var(--space-2) 0 var(--space-5);
    font-size: var(--text-md);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .notes {
    max-width: 72ch;
    padding-block-start: var(--space-4);
    border-top: 3px solid var(--text);
    font-size: var(--text-md);
    line-height: 1.6;
    user-select: text;
    overflow-wrap: anywhere;
  }

  .notes :global(:is(h2, h3, h4)) {
    margin: var(--space-4) 0 var(--space-1);
    font-size: var(--text-xl);
    line-height: var(--leading-xl);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  .notes :global(h4) {
    font-size: var(--text-lg);
  }

  .notes :global(p) {
    margin: 0;
  }

  .notes :global(li) {
    margin-inline-start: 1.2em;
  }

  .notes :global(br) {
    display: block;
    content: "";
    height: var(--space-2);
  }

  .notes :global(hr) {
    margin-block: var(--space-4);
    border: none;
    border-top: var(--hairline) solid var(--separator);
  }

  .notes :global(a) {
    color: var(--accent-hi);
  }

  .notes :global(code) {
    font-family: var(--font-mono);
    font-size: 0.88em;
  }

  .notes :global(pre) {
    margin-block: var(--space-2);
    padding: var(--space-3);
    overflow-x: auto;
    background: var(--fill-1);
  }
</style>
