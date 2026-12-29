<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { t } from "$lib/i18n";
  import {
    getChangelogVisible,
    getChangelogBody,
    getCurrentVersion,
    dismissChangelog,
  } from "$lib/stores/changelog-store.svelte";

  let visible = $derived(getChangelogVisible());
  let body = $derived(getChangelogBody());
  let version = $derived(getCurrentVersion());

  let dialogEl = $state<HTMLDialogElement | null>(null);
  let closing = $state(false);
  let previousFocusEl = $state<HTMLElement | null>(null);

  $effect(() => {
    if (visible && dialogEl && !dialogEl.open) {
      previousFocusEl = document.activeElement as HTMLElement;
      dialogEl.showModal();
    }
  });

  function handleClose() {
    closing = true;
    setTimeout(() => {
      closing = false;
      dialogEl?.close();
      dismissChangelog();
      previousFocusEl?.focus();
      previousFocusEl = null;
    }, 150);
  }

  function handleBackdropClick(e: MouseEvent) {
    if (e.target === dialogEl) {
      handleClose();
    }
  }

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

{#if visible}
  <dialog
    bind:this={dialogEl}
    class="sheet"
    class:closing
    aria-labelledby="changelog-title"
    aria-modal="true"
    onclick={handleBackdropClick}
    oncancel={(e) => {
      e.preventDefault();
      handleClose();
    }}
  >
    <div class="sheet-content">
      <header class="sheet-head">
        <h2 id="changelog-title" class="sheet-title">
          {$t("changelog.title")}{#if version}<span class="version">{version}</span>{/if}
        </h2>
        <button type="button" class="btn btn-icon" onclick={handleClose} aria-label={$t("common.close")}>
          <LineIcon name="close" size={16} />
        </button>
      </header>
      <div class="sheet-body">
        {#if body}
          <div class="markdown-content">{@html renderMarkdown(body)}</div>
        {:else}
          <p>{$t("changelog.empty")}</p>
        {/if}
      </div>
      <footer class="sheet-foot">
        <button type="button" class="btn btn-lg" onclick={handleClose}>{$t("common.close")}</button>
      </footer>
    </div>
  </dialog>
{/if}

<style>
  .version {
    margin-inline-start: 0.35em;
    color: var(--accent-hi);
    font-variant-numeric: tabular-nums;
  }

  .markdown-content {
    font-size: var(--text-base);
    line-height: 1.6;
    color: var(--text);
  }

  .markdown-content :global(h2) {
    font-size: var(--text-lg);
    font-weight: 600;
    margin: 0 0 calc(var(--padding) / 2);
    letter-spacing: var(--track-snug);
  }

  .markdown-content :global(h3) {
    font-size: var(--text-md);
    font-weight: 600;
    margin: var(--padding) 0 calc(var(--padding) / 2);
  }

  .markdown-content :global(h4) {
    font-size: var(--text-base);
    font-weight: 600;
    margin: var(--padding) 0 calc(var(--padding) / 4);
    
  }

  .markdown-content :global(p) {
    margin: 0 0 4px;
  }

  .markdown-content :global(li) {
    margin: 0 0 4px;
    margin-inline-start: var(--space-4);
  }

  .markdown-content :global(strong) {
    font-weight: 600;
  }

  .markdown-content :global(pre) {
    background: var(--fill-1);
    border-radius: var(--radius-sm);
    padding: var(--space-3);
    overflow-x: auto;
    margin: var(--space-2) 0;
  }

  .markdown-content :global(pre code) {
    background: transparent;
    padding: 0;
  }

  .markdown-content :global(hr) {
    border: none;
    height: 1px;
    background: var(--border);
    margin: var(--space-4) 0;
  }

  .markdown-content :global(code) {
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    padding: 1px 5px;
    background: var(--button-elevated);
    border-radius: var(--radius-xs);
  }

  .markdown-content :global(a) {
    color: var(--accent-hi);
    text-decoration: none;
  }

  @media (hover: hover) {
    .markdown-content :global(a:hover) {
      text-decoration: underline;
    }
  }

  .markdown-content :global(br) {
    display: block;
    content: "";
    margin-top: 4px;
  }
</style>
