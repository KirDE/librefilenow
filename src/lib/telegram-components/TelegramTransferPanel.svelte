<script lang="ts">
  import { toBody } from "$lib/to-body";
  import { t } from "$lib/i18n";
  type TransferRecord = {
    id: number;
    fileName: string;
    sizeBytes?: number;
    percent: number;
    status: "downloading" | "done" | "error";
    error?: string;
    completedAt?: number;
    path?: string;
  };

  let {
    open = $bindable(false),
    active,
    history,
    onClearHistory,
  } = $props<{
    open: boolean;
    active: TransferRecord[];
    history: TransferRecord[];
    onClearHistory?: () => void;
  }>();

  function close() {
    open = false;
  }

  function fmtSize(n: number | undefined): string {
    if (!n) return "—";
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  function fmtTime(ts: number | undefined): string {
    if (!ts) return "";
    const d = new Date(ts);
    return d.toLocaleString();
  }
</script>

{#if open}
  <div
    use:toBody
    class="overlay"
    role="presentation"
    onclick={(e) => { if (e.target === e.currentTarget) close(); }}
    onkeydown={(e) => { if (e.key === "Escape") close(); }}
  >
    <aside class="drawer" role="dialog" aria-modal="true" aria-label={$t("telegram.transfers.title")}>
      <header class="drawer-header">
        <div>
          <h2>{$t("telegram.transfers.title")}</h2>
          <p class="subtitle">{$t("telegram.transfers.subtitle", { active: active.length, history: history.length })}</p>
        </div>
        <button type="button" class="btn btn-icon btn-ghost" onclick={close} aria-label={$t("common.close")}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 6L6 18" />
            <path d="M6 6l12 12" />
          </svg>
        </button>
      </header>

      <div class="drawer-body">
        <section>
          <span class="section-label">{$t("telegram.transfers.in_progress")}</span>
          {#if active.length === 0}
            <p class="empty-text">{$t("telegram.transfers.no_active")}</p>
          {:else}
            <ul class="transfer-list">
              {#each active as item (item.id)}
                <li class="transfer-item">
                  <div class="transfer-info">
                    <span class="transfer-name">{item.fileName}</span>
                    <span class="transfer-meta">{fmtSize(item.sizeBytes)}, {Math.round(item.percent)}%</span>
                  </div>
                  <div class="progress-outer">
                    <div class="progress-inner" style:width="{Math.max(2, Math.min(100, item.percent))}%"></div>
                  </div>
                </li>
              {/each}
            </ul>
          {/if}
        </section>

        <section>
          <div class="section-row">
            <span class="section-label">{$t("telegram.transfers.history")}</span>
            {#if history.length > 0 && onClearHistory}
              <button type="button" class="btn" onclick={onClearHistory}>{$t("telegram.transfers.clear_history")}</button>
            {/if}
          </div>
          {#if history.length === 0}
            <p class="empty-text">{$t("telegram.transfers.no_history")}</p>
          {:else}
            <ul class="transfer-list">
              {#each history as item (item.id)}
                <li class="transfer-item history-item">
                  <span class="status-dot" class:status-error={item.status === "error"} class:status-done={item.status === "done"}></span>
                  <div class="transfer-info">
                    <span class="transfer-name">{item.fileName}</span>
                    <span class="transfer-meta">
                      {item.status === "done" ? $t("telegram.transfers.status_done") : $t("telegram.transfers.status_error")}
                     , {fmtSize(item.sizeBytes)}
                      {#if item.completedAt}{fmtTime(item.completedAt)}{/if}
                    </span>
                    {#if item.error}<span class="transfer-error">{item.error}</span>{/if}
                  </div>
                </li>
              {/each}
            </ul>
          {/if}
        </section>
      </div>
    </aside>
  </div>
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    background: var(--dialog-backdrop);
    z-index: 100;
    display: flex;
    justify-content: flex-end;
    animation: fade-in 150ms ease;
  }

  .drawer {
    width: min(440px, 100vw);
    height: 100%;
    background: var(--popup-bg);
    display: flex;
    flex-direction: column;
    animation: slide-in 200ms cubic-bezier(0.22, 1, 0.36, 1);
    box-shadow: var(--elev-3);
  }

  @keyframes fade-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @keyframes slide-in {
    from { transform: translateX(20px); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }

  .drawer-header {
    display: flex;
    align-items: flex-start;
    gap: var(--padding);
    padding: var(--space-5) var(--space-5) var(--space-3);
    border-bottom: none;
  }

  .drawer-header > div {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .drawer-header h2 {
    margin: 0;
    font-size: var(--text-2xl);
    line-height: var(--leading-2xl);
    letter-spacing: var(--track-tight);
    font-weight: 700;
    color: var(--text);
  }

  .subtitle {
    margin: 0;
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .drawer-body {
    flex: 1;
    overflow-y: auto;
    padding: var(--space-3) var(--space-5) var(--space-5);
    display: flex;
    flex-direction: column;
    gap: calc(var(--padding) * 1.5);
  }

  .section-label {
    font-size: var(--text-lg);
    font-weight: 600;
    color: var(--text);
  }

  .section-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 6px;
  }

  .empty-text {
    margin: 8px 0 0;
    font-size: var(--text-base);
    color: var(--text-muted);
    text-align: start;
    padding: var(--padding) 0;
  }

  .transfer-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .transfer-item {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 0;
    border-bottom: var(--hairline) solid var(--separator);
  }

  .history-item {
    flex-direction: row;
    align-items: flex-start;
    gap: 10px;
  }

  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--text-muted);
    margin-top: 6px;
    flex-shrink: 0;
  }

  .status-dot.status-done {
    background: var(--success);
  }

  .status-dot.status-error {
    background: var(--danger);
  }

  .transfer-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .transfer-name {
    font-size: var(--text-base);
    font-weight: 500;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .transfer-meta {
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .transfer-error {
    font-size: var(--text-base);
    color: var(--danger);
    margin-top: 2px;
  }

  .progress-outer {
    width: 100%;
    height: 4px;
    background: var(--button-elevated);
    border-radius: 2px;
    overflow: hidden;
  }

  .progress-inner {
    height: 100%;
    background: var(--accent);
    border-radius: 2px;
    transition: width 200ms;
  }
</style>
