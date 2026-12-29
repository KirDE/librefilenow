<script lang="ts">
  import { toBody } from "$lib/to-body";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import { t } from "$lib/i18n";
  import {
    telegramGetSelf,
    telegramAccountsList,
    telegramAccountsSaveCurrent,
    telegramAccountsRestore,
    telegramAccountsRemove,
    telegramAccountsRename,
    telegramAccountsBackupNow,
    telegramAccountsListBackups,
    type TelegramAccountProfile,
    type TelegramSelf,
  } from "$lib/telegram-bridge";

  let { open = $bindable(false), sessionPhone } = $props<{ open: boolean; sessionPhone: string }>();

  let loading = $state(false);
  let error = $state("");
  let me = $state<TelegramSelf | null>(null);
  let profiles = $state<TelegramAccountProfile[]>([]);
  let backups = $state<Array<{ name: string; modified_at: number }>>([]);

  let saveOpen = $state(false);
  let saveLabel = $state("");
  let saveBusy = $state(false);

  let renameId = $state<string | null>(null);
  let renameLabel = $state("");
  let renameBusy = $state(false);

  let confirmDeleteId = $state<string | null>(null);
  let confirmRestoreId = $state<string | null>(null);
  let actionBusy = $state(false);

  $effect(() => {
    if (open) load();
  });

  async function load() {
    loading = true;
    error = "";
    try {
      const [selfInfo, list, bks] = await Promise.all([
        telegramGetSelf().catch(() => null),
        telegramAccountsList().catch(() => []),
        telegramAccountsListBackups().catch(() => []),
      ]);
      me = selfInfo;
      profiles = Array.isArray(list) ? list : [];
      backups = Array.isArray(bks) ? bks : [];
    } catch (e: any) {
      const msg = typeof e === "string" ? e : (e?.message ?? "");
      error = msg || $t("common.error");
    } finally {
      loading = false;
    }
  }

  function close() {
    if (actionBusy || saveBusy || renameBusy) return;
    open = false;
  }

  function openSaveDialog() {
    saveLabel = me?.first_name ? `${me.first_name}${me.last_name ? " " + me.last_name : ""}` : "";
    saveOpen = true;
  }

  async function commitSave() {
    if (saveBusy) return;
    saveBusy = true;
    try {
      const profile = await telegramAccountsSaveCurrent({
        label: saveLabel.trim(),
        phone: sessionPhone || me?.phone || undefined,
        userId: me?.user_id,
      });
      showToast("info", $t("telegram.accounts.toast_saved", { name: profile.label }));
      saveOpen = false;
      saveLabel = "";
      await load();
    } catch (e: any) {
      showToast("error", typeof e === "string" ? e : (e?.message ?? $t("common.error")));
    } finally {
      saveBusy = false;
    }
  }

  function startRename(p: TelegramAccountProfile) {
    renameId = p.id;
    renameLabel = p.label;
  }

  async function commitRename() {
    if (!renameId || renameBusy) return;
    renameBusy = true;
    try {
      await telegramAccountsRename({ id: renameId, label: renameLabel.trim() });
      renameId = null;
      renameLabel = "";
      await load();
    } catch (e: any) {
      showToast("error", typeof e === "string" ? e : (e?.message ?? $t("common.error")));
    } finally {
      renameBusy = false;
    }
  }

  async function commitRestore() {
    if (!confirmRestoreId || actionBusy) return;
    actionBusy = true;
    try {
      await telegramAccountsRestore({ id: confirmRestoreId });
      showToast("info", $t("telegram.accounts.toast_activated"));
      confirmRestoreId = null;
      await load();
    } catch (e: any) {
      showToast("error", typeof e === "string" ? e : (e?.message ?? $t("common.error")));
    } finally {
      actionBusy = false;
    }
  }

  async function commitDelete() {
    if (!confirmDeleteId || actionBusy) return;
    actionBusy = true;
    try {
      await telegramAccountsRemove({ id: confirmDeleteId });
      showToast("info", $t("telegram.accounts.toast_removed"));
      confirmDeleteId = null;
      await load();
    } catch (e: any) {
      showToast("error", typeof e === "string" ? e : (e?.message ?? $t("common.error")));
    } finally {
      actionBusy = false;
    }
  }

  async function backupNow() {
    actionBusy = true;
    try {
      const r = await telegramAccountsBackupNow();
      showToast("info", $t("telegram.accounts.toast_backup_created", { name: r.name }));
      await load();
    } catch (e: any) {
      showToast("error", typeof e === "string" ? e : (e?.message ?? $t("common.error")));
    } finally {
      actionBusy = false;
    }
  }

  function fmtDate(ts: number): string {
    if (!ts) return "—";
    return new Date(ts * 1000).toLocaleDateString();
  }

  function profileById(id: string | null): TelegramAccountProfile | undefined {
    if (!id) return undefined;
    return profiles.find((p) => p.id === id);
  }

  function initials(label: string): string {
    const parts = label.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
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
    <aside class="panel" role="dialog" aria-modal="true" aria-label={$t("telegram.accounts.aria_manage")}>
      <header class="panel-header">
        <div>
          <h2>{$t("telegram.accounts.title")}</h2>
          <p class="subtitle">{$t("telegram.accounts.subtitle")}</p>
        </div>
        <button type="button" class="btn btn-icon btn-ghost" onclick={close} aria-label={$t("common.close")}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 6L6 18" />
            <path d="M6 6l12 12" />
          </svg>
        </button>
      </header>

      <div class="body">
        {#if loading}
          <div class="status"><span class="spinner"></span></div>
        {:else if error}
          <div class="status status-error">{error}</div>
        {:else}
          <section class="active-card">
            <span class="section-label">{$t("telegram.accounts.active_account")}</span>
            <div class="active-row">
              <div class="active-avatar">
                {me ? initials(`${me.first_name} ${me.last_name ?? ""}`.trim() || sessionPhone) : "?"}
              </div>
              <div class="active-info">
                <span class="active-name">
                  {#if me}
                    {me.first_name}{me.last_name ? " " + me.last_name : ""}
                  {:else}
                    {sessionPhone || $t("telegram.accounts.local_session")}
                  {/if}
                </span>
                <span class="active-meta">
                  {#if sessionPhone}{sessionPhone}{/if}
                  {#if me?.username}, @{me.username}{/if}
                </span>
              </div>
              <span class="active-badge">{$t("telegram.accounts.badge_active")}</span>
            </div>
            <button
              type="button"
              class="btn btn-primary"
              onclick={openSaveDialog}
              disabled={!sessionPhone && !me}
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z" />
                <path d="M17 21v-8H7v8M7 3v5h8" />
              </svg>
              {$t("telegram.accounts.save_as_profile")}
            </button>
          </section>

          <section>
            <div class="section-row">
              <span class="section-label">{$t("telegram.accounts.saved_profiles")}</span>
              <span class="section-count">{profiles.length}</span>
            </div>
            {#if profiles.length === 0}
              <div class="empty-state">
                <p class="empty-title">{$t("telegram.accounts.no_profiles")}</p>
                <p class="empty-desc">
                  {$t("telegram.accounts.no_profiles_desc")}
                </p>
              </div>
            {:else}
              <ul class="profile-list">
                {#each profiles as p (p.id)}
                  <li class="profile-card">
                    {#if renameId === p.id}
                      <form
                        class="rename-row"
                        onsubmit={(e) => { e.preventDefault(); commitRename(); }}
                      >
                        <input
                          type="text"
                          class="input"
                          bind:value={renameLabel}
                          disabled={renameBusy}
                          autofocus
                        />
                        <button type="submit" class="btn" disabled={renameBusy || !renameLabel.trim()}>OK</button>
                        <button type="button" class="btn" onclick={() => (renameId = null)} disabled={renameBusy}>{$t("common.cancel")}</button>
                      </form>
                    {:else}
                      <div class="profile-row">
                        <div class="profile-avatar">{initials(p.label)}</div>
                        <div class="profile-info">
                          <span class="profile-label">{p.label}</span>
                          <span class="profile-meta">
                            {#if p.phone_redacted}{p.phone_redacted}{:else}—{/if}
                            , {$t("telegram.accounts.created_at", { date: fmtDate(p.created_at) })}
                          </span>
                        </div>
                      </div>
                      <div class="profile-actions">
                        <button type="button" class="btn" onclick={() => startRename(p)}>{$t("telegram.accounts.rename")}</button>
                        <button type="button" class="btn btn-primary" onclick={() => (confirmRestoreId = p.id)}>
                          {$t("telegram.accounts.activate")}
                        </button>
                        <button type="button" class="btn btn-destructive btn-icon" onclick={() => (confirmDeleteId = p.id)} aria-label={$t("telegram.accounts.remove")}>
                          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-2 14a2 2 0 01-2 2H9a2 2 0 01-2-2L5 6" />
                          </svg>
                        </button>
                      </div>
                    {/if}
                  </li>
                {/each}
              </ul>
            {/if}
          </section>

          <section>
            <div class="section-row">
              <span class="section-label">{$t("telegram.accounts.backups")}</span>
              <button type="button" class="btn" onclick={backupNow} disabled={actionBusy || (!sessionPhone && !me)}>
                {$t("telegram.accounts.create_backup")}
              </button>
            </div>
            {#if backups.length === 0}
              <p class="empty-text">{$t("telegram.accounts.no_backups")}</p>
            {:else}
              <ul class="backup-list">
                {#each backups as b (b.name)}
                  <li class="backup-item">
                    <span class="backup-name">{b.name}</span>
                    <span class="backup-date">{fmtDate(b.modified_at)}</span>
                  </li>
                {/each}
              </ul>
            {/if}
          </section>
        {/if}
      </div>
    </aside>
  </div>

  {#if saveOpen}
    <div
      use:toBody
    class="dialog-overlay"
      role="presentation"
      onclick={(e) => { if (e.target === e.currentTarget && !saveBusy) saveOpen = false; }}
      onkeydown={() => {}}
    >
      <div class="dialog" role="dialog" aria-modal="true">
        <h3>{$t("telegram.accounts.save_modal_title")}</h3>
        <p>{$t("telegram.accounts.save_modal_desc")}</p>
        <form onsubmit={(e) => { e.preventDefault(); commitSave(); }}>
          <input
            type="text"
            class="input"
            placeholder={$t("telegram.accounts.profile_name_placeholder")}
            bind:value={saveLabel}
            disabled={saveBusy}
            autofocus
            required
          />
          <div class="dialog-actions">
            <button type="button" class="btn" onclick={() => (saveOpen = false)} disabled={saveBusy}>{$t("common.cancel")}</button>
            <button type="submit" class="btn btn-primary" disabled={saveBusy || !saveLabel.trim()}>
              {saveBusy ? $t("telegram.accounts.saving") : $t("telegram.accounts.save_profile_btn")}
            </button>
          </div>
        </form>
      </div>
    </div>
  {/if}

  {#if confirmRestoreId}
    {@const p = profileById(confirmRestoreId)}
    <div
      use:toBody
    class="dialog-overlay"
      role="presentation"
      onclick={(e) => { if (e.target === e.currentTarget && !actionBusy) confirmRestoreId = null; }}
      onkeydown={() => {}}
    >
      <div class="dialog" role="dialog" aria-modal="true">
        <h3>{$t("telegram.accounts.activate_modal_title", { name: p?.label ?? "" })}</h3>
        <p>
          {$t("telegram.accounts.activate_modal_desc")}
        </p>
        <div class="dialog-actions">
          <button type="button" class="btn" onclick={() => (confirmRestoreId = null)} disabled={actionBusy}>{$t("common.cancel")}</button>
          <button type="button" class="btn btn-primary" onclick={commitRestore} disabled={actionBusy}>
            {actionBusy ? $t("telegram.accounts.activating") : $t("telegram.accounts.activate_and_restart")}
          </button>
        </div>
      </div>
    </div>
  {/if}

  {#if confirmDeleteId}
    {@const p = profileById(confirmDeleteId)}
    <div
      use:toBody
    class="dialog-overlay"
      role="presentation"
      onclick={(e) => { if (e.target === e.currentTarget && !actionBusy) confirmDeleteId = null; }}
      onkeydown={() => {}}
    >
      <div class="dialog" role="dialog" aria-modal="true">
        <h3>{$t("telegram.accounts.delete_modal_title", { name: p?.label ?? "" })}</h3>
        <p class="warn">
          {$t("telegram.accounts.delete_modal_desc")}
        </p>
        <div class="dialog-actions">
          <button type="button" class="btn" onclick={() => (confirmDeleteId = null)} disabled={actionBusy}>{$t("common.cancel")}</button>
          <button type="button" class="btn btn-destructive" onclick={commitDelete} disabled={actionBusy}>
            {actionBusy ? $t("telegram.accounts.removing") : $t("telegram.accounts.remove_profile_btn")}
          </button>
        </div>
      </div>
    </div>
  {/if}
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    background: var(--dialog-backdrop);
    z-index: 130;
    display: flex;
    justify-content: flex-end;
    animation: fade-in 150ms ease;
  }

  @keyframes fade-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  .panel {
    width: min(480px, 100vw);
    height: 100%;
    background: var(--popup-bg);
    display: flex;
    flex-direction: column;
    box-shadow: var(--elev-3);
    animation: slide-in 200ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  @keyframes slide-in {
    from { transform: translateX(20px); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }

  .panel-header {
    display: flex;
    align-items: flex-start;
    gap: var(--padding);
    padding: var(--space-5) var(--space-5) var(--space-3);
    border-bottom: none;
  }

  .panel-header > div {
    flex: 1;
  }

  .panel-header h2 {
    margin: 0;
    font-size: var(--text-2xl);
    line-height: var(--leading-2xl);
    letter-spacing: var(--track-tight);
    color: var(--text);
    font-weight: 700;
  }

  .subtitle {
    margin: 4px 0 0;
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .body {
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
    margin-bottom: 8px;
  }

  .section-count {
    font-size: var(--text-base);
    color: var(--text-muted);
    background: var(--button-elevated);
    padding: 2px 10px;
    border-radius: var(--radius-sm);
  }

  .active-card {
    border-radius: var(--border-radius);
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .active-row {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .active-avatar {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: var(--accent-soft);
    color: var(--accent-hi);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--text-lg);
    font-weight: 600;
    flex-shrink: 0;
  }

  .active-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .active-name {
    font-size: var(--text-md);
    font-weight: 600;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .active-meta {
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .active-badge {
    font-size: var(--text-base);
    font-weight: 700;
    background: var(--success);
    color: var(--on-accent);
    padding: 3px 10px;
    border-radius: var(--radius-sm);
  }

  .empty-state {
    text-align: start;
    padding: 0;
    border-radius: var(--border-radius);
  }

  .empty-title {
    margin: 0 0 6px 0;
    font-size: var(--text-base);
    color: var(--text);
    font-weight: 500;
  }

  .empty-desc {
    margin: 0;
    font-size: var(--text-base);
    color: var(--text-muted);
    line-height: 1.5;
  }

  .empty-text {
    margin: 0;
    font-size: var(--text-base);
    color: var(--text-muted);
    text-align: start;
    padding: 12px 0;
  }

  .profile-list,
  .backup-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .profile-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 0;
    border-bottom: var(--hairline) solid var(--separator);
  }

  .profile-row {
    display: flex;
    align-items: center;
    gap: 12px;
    flex: 1;
    min-width: 0;
  }

  .profile-avatar {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: var(--accent-soft);
    color: var(--accent-hi);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--text-base);
    font-weight: 600;
    flex-shrink: 0;
  }

  .profile-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .profile-label {
    font-size: var(--text-base);
    font-weight: 500;
    color: var(--text);
  }

  .profile-meta {
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .profile-actions {
    display: flex;
    gap: 4px;
    align-items: center;
    flex-shrink: 0;
  }

  .rename-row {
    display: flex;
    width: 100%;
    gap: 6px;
    align-items: center;
  }

  .rename-row .input {
    flex: 1;
  }

  .backup-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 0;
    font-size: var(--text-base);
    border-bottom: var(--hairline) solid var(--separator);
  }

  .backup-name {
    color: var(--text);
    font-family: var(--font-mono);
  }

  .backup-date {
    color: var(--text-muted);
  }

  .status {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: calc(var(--padding) * 3);
    gap: 12px;
    color: var(--text-muted);
  }

  .status-error {
    color: var(--danger);
  }

  .dialog-overlay {
    position: fixed;
    inset: 0;
    background: var(--dialog-backdrop);
    z-index: 200;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--padding);
  }

  .dialog {
    width: min(420px, 100%);
    background: var(--popup-bg);
    padding: calc(var(--padding) * 1.5);
    border-radius: var(--border-radius);
    display: flex;
    flex-direction: column;
    gap: var(--padding);
    box-shadow: var(--elev-3);
  }

  .dialog h3 {
    margin: 0;
    font-size: var(--text-2xl);
    line-height: var(--leading-2xl);
    letter-spacing: var(--track-tight);
    color: var(--text);
    font-weight: 700;
  }

  .dialog p {
    margin: 0;
    font-size: var(--text-base);
    color: var(--text-muted);
    line-height: 1.5;
  }

  .dialog .warn {
    color: var(--danger);
    font-weight: 500;
  }

  .dialog form {
    display: flex;
    flex-direction: column;
    gap: var(--padding);
  }

  .dialog-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
