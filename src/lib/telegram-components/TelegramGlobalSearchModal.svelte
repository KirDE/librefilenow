<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { toBody } from "$lib/to-body";
  import { t } from "$lib/i18n";
  import { telegramSearchGlobalHits, type TelegramGlobalSearchHit } from "$lib/telegram-bridge";

  let {
    open = $bindable(false),
    onPickResult,
  } = $props<{
    open: boolean;
    onPickResult?: (hit: TelegramGlobalSearchHit) => void;
  }>();

  let query = $state("");
  let inputRef: HTMLInputElement | null = $state(null);
  let results = $state<TelegramGlobalSearchHit[]>([]);
  let loading = $state(false);
  let error = $state("");
  let debounce: ReturnType<typeof setTimeout> | null = null;

  $effect(() => {
    if (open) {
      query = "";
      results = [];
      error = "";
      setTimeout(() => inputRef?.focus(), 50);
    }
  });

  function close() {
    open = false;
  }

  function onInput() {
    if (debounce) clearTimeout(debounce);
    if (!query.trim()) {
      results = [];
      loading = false;
      return;
    }
    debounce = setTimeout(runSearch, 350);
  }

  async function runSearch() {
    const q = query.trim();
    if (!q) return;
    loading = true;
    error = "";
    try {
      results = await telegramSearchGlobalHits({ query: q, limit: 50 });
    } catch (e: any) {
      error = typeof e === "string" ? e : (e?.message ?? $t("common.error"));
      results = [];
    } finally {
      loading = false;
    }
  }

  function pick(hit: TelegramGlobalSearchHit) {
    onPickResult?.(hit);
    close();
  }

  function fmtSize(n: number): string {
    if (n === 0) return "—";
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  const MEDIA_ICON: Record<string, "image" | "video" | "audio" | "link"> = { photo: "image", video: "video", audio: "audio", webpage: "link" };
</script>

{#if open}
  <div
    use:toBody
    class="overlay"
    role="presentation"
    onclick={(e) => { if (e.target === e.currentTarget) close(); }}
    onkeydown={(e) => { if (e.key === "Escape") close(); }}
  >
    <div class="modal" role="dialog" aria-modal="true" aria-label={$t("telegram.global_search.aria_label")}>
      <header class="modal-header">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="search-icon">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="text"
          class="search-input"
          placeholder={$t("telegram.global_search.placeholder")}
          bind:value={query}
          bind:this={inputRef}
          oninput={onInput}
        />
        <kbd class="kbd">Esc</kbd>
      </header>

      <div class="results-area">
        {#if loading}
          <div class="status"><span class="spinner"></span></div>
        {:else if error}
          <div class="status status-error">{error}</div>
        {:else if !query.trim()}
          <div class="status">{$t("telegram.global_search.type_to_search")}</div>
        {:else if results.length === 0}
          <div class="status">{$t("telegram.global_search.no_results", { query })}</div>
        {:else}
          <ul class="results-list">
            {#each results as hit (hit.chat_id + ":" + hit.message_id)}
              <li>
                <button type="button" class="hit" onclick={() => pick(hit)}>
                  <span class="hit-icon"><LineIcon name={MEDIA_ICON[hit.media_type] ?? "document"} size={20} /></span>
                  <div class="hit-info">
                    <span class="hit-title">{hit.file_name}</span>
                    <span class="hit-meta">
                      {hit.chat_title}
                      <span class="hit-dot">·</span>
                      {fmtSize(hit.file_size)}
                    </span>
                  </div>
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" class="hit-arrow">
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </button>
              </li>
            {/each}
          </ul>
          <div class="results-footer">
            <span>{$t("telegram.global_search.results_count", { count: results.length, plural: results.length === 1 ? "" : "s" })}</span>
            <span class="kbd-hint">{$t("telegram.global_search.kbd_hint")}</span>
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    background: var(--dialog-backdrop);
    z-index: 180;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding-top: 10vh;
    animation: fade-in 120ms ease;
  }

  @keyframes fade-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  .modal {
    width: min(680px, 92vw);
    max-height: 75vh;
    background: var(--popup-bg);
    border-radius: var(--border-radius);
    display: flex;
    flex-direction: column;
    box-shadow: var(--elev-3);
    overflow: hidden;
  }

  .modal-header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: var(--space-5) var(--space-5) var(--space-3);
    border-bottom: none;
  }

  .search-icon {
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .search-input {
    flex: 1;
    background: transparent;
    border: none;
    color: var(--text);
    font-family: inherit;
    font-size: var(--text-md);
    outline: none;
  }

  .search-input::placeholder {
    color: var(--text-muted);
  }

  .kbd {
    font-family: var(--font-mono);
    font-size: var(--text-base);
    padding: 2px 6px;
    border-radius: 4px;
    background: var(--button-elevated);
    color: var(--text-muted);
    border: none;
    flex-shrink: 0;
  }

  .results-area {
    flex: 1;
    overflow-y: auto;
    min-height: 60px;
  }

  .status {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 32px 16px;
    color: var(--text-muted);
    font-size: var(--text-base);
  }

  .status-error {
    color: var(--danger);
  }

  .results-list {
    list-style: none;
    margin: 0;
    padding: 6px;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .hit {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 0;
    border: none;
    color: var(--text);
    font-family: inherit;
    text-align: left;
    cursor: pointer;
    transition: background 120ms;
    border-bottom: var(--hairline) solid var(--separator);
  }

  .hit:hover {
    background: color-mix(in oklab, var(--accent, var(--accent)) 12%, transparent);
  }

  .hit-icon {
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--button-elevated);
    border-radius: var(--border-radius);
    font-size: var(--text-lg);
    flex-shrink: 0;
  }

  .hit-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .hit-title {
    font-size: var(--text-md);
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .hit-meta {
    font-size: var(--text-base);
    color: var(--text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .hit-dot {
    margin: 0 4px;
  }

  .hit-arrow {
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .results-footer {
    display: flex;
    justify-content: space-between;
    padding: 8px 18px;
    border-top: none;
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .kbd-hint {
    font-family: var(--font-mono);
  }
</style>
