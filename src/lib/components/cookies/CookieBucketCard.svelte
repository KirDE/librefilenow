<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { t } from "$lib/i18n";
  import { open as openShell } from "@tauri-apps/plugin-shell";
  import PlatformLogo from "./PlatformLogo.svelte";

  type Account = {
    slug: string;
    alias: string;
    source_url: string | null;
    source_label: string | null;
    captured_at_ms: number;
    cookie_count: number;
    last_used_at_ms: number | null;
  };

  type Bucket = {
    domain: string;
    platform_kind: string;
    enabled?: boolean;
    accounts: Account[];
  };

  type HealthItem = { status: string; age_days: number; expires_in_days: number };

  type Props = {
    bucket: Bucket;
    health?: Record<string, HealthItem>;
    testing?: Record<string, boolean>;
    onView: (domain: string, slug: string) => void;
    onExport: (domain: string, slug: string) => void;
    onRename: (domain: string, slug: string, currentAlias: string) => void;
    onClear: (domain: string, slug: string) => void;
    onAddAccount?: (domain: string) => void;
    onTest?: (domain: string, slug: string) => void;
    onToggleEnabled?: (domain: string, enabled: boolean) => void;
    selected?: Record<string, boolean>;
    onToggleSelection?: (domain: string, slug: string, checked: boolean) => void;
  };

  let {
    bucket,
    health = {},
    testing = {},
    onView,
    onExport,
    onRename,
    onClear,
    onAddAccount,
    onTest,
    onToggleEnabled,
    selected = {},
    onToggleSelection,
  }: Props = $props();
  let bucketEnabled = $derived(bucket.enabled !== false);

  let primaryAccount = $derived(bucket.accounts.find((a) => a.slug === "_default") ?? bucket.accounts[0]);
  let extraAccounts = $derived(bucket.accounts.filter((a) => a !== primaryAccount));
  let isEditing = $state(false);
  let editValue = $state("");
  let inputRef = $state<HTMLInputElement | null>(null);

  let primaryHealth = $derived(primaryAccount ? health[primaryAccount.slug] : undefined);
  let sourceUrl = $derived.by(() => displaySourceUrl(primaryAccount?.source_url ?? null, bucket.domain));

  let status = $derived.by(() => {
    if (!primaryAccount) return "empty";
    if (primaryHealth) {
      if (primaryHealth.status === "fresh") return "fresh";
      if (primaryHealth.status === "stale") return "aging";
      return "stale";
    }
    const ageMs = Date.now() - primaryAccount.captured_at_ms;
    const dayMs = 24 * 60 * 60 * 1000;
    if (ageMs < dayMs) return "fresh";
    if (ageMs < 28 * dayMs) return "aging";
    return "stale";
  });

  let statusLabel = $derived.by(() => {
    if (status === "fresh") return $t("settings.cookies.status_fresh") as string;
    if (status === "aging") return $t("settings.cookies.status_aging") as string;
    if (status === "stale") return $t("settings.cookies.status_stale") as string;
    return $t("settings.cookies.status_empty") as string;
  });

  function fmtAgo(ms: number): string {
    const seconds = Math.floor((Date.now() - ms) / 1000);
    if (seconds < 60) return $t("settings.cookies.time_just_now") as string;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return ($t("settings.cookies.time_minutes", { count: String(minutes) }) as string) || `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return ($t("settings.cookies.time_hours", { count: String(hours) }) as string) || `${hours}h`;
    const days = Math.floor(hours / 24);
    if (days < 30) return ($t("settings.cookies.time_days", { count: String(days) }) as string) || `${days}d`;
    const months = Math.floor(days / 30);
    if (months < 12) return ($t("settings.cookies.time_months", { count: String(months) }) as string) || `${months}m`;
    const years = Math.floor(months / 12);
    return ($t("settings.cookies.time_years", { count: String(years) }) as string) || `${years}y`;
  }

  function platformDisplayName(kind: string, domain: string): string {
    const map: Record<string, string> = {
      youtube: "YouTube",
      youtube_music: "YouTube Music",
      soundcloud: "SoundCloud",
      spotify: "Spotify",
      twitch: "Twitch",
      instagram: "Instagram",
      x_twitter: "X",
      vimeo: "Vimeo",
      tiktok: "TikTok",
      bilibili: "Bilibili",
      reddit: "Reddit",
      pinterest: "Pinterest",
      bluesky: "Bluesky",
    };
    return map[kind] ?? domain;
  }

  function startEdit() {
    if (!primaryAccount) return;
    editValue = primaryAccount.alias;
    isEditing = true;
    queueMicrotask(() => inputRef?.focus());
  }

  function commitEdit() {
    if (!primaryAccount) return;
    const trimmed = editValue.trim();
    if (trimmed && trimmed !== primaryAccount.alias) {
      onRename(bucket.domain, primaryAccount.slug, trimmed);
    }
    isEditing = false;
  }

  function cancelEdit() {
    isEditing = false;
    editValue = "";
  }

  function onAliasKey(e: KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      commitEdit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancelEdit();
    }
  }

  function siteHostForDomain(domain: string): string {
    const host = domain.trim().replace(/^\./, "").toLowerCase();
    if (host.endsWith("bilibili.com")) return "www.bilibili.com";
    const parts = host.split(".").filter(Boolean);
    if (parts.length >= 2) return parts.slice(-2).join(".");
    return host;
  }

  function displaySourceUrl(rawUrl: string | null, domain: string): string | null {
    const host = siteHostForDomain(domain);
    if (!host) return rawUrl;
    const siteUrl = `https://${host}/`;
    if (!rawUrl) return null;
    try {
      const parsed = new URL(rawUrl);
      const sourceHost = siteHostForDomain(parsed.hostname);
      if (sourceHost === host) return siteUrl;
    } catch {
      return siteUrl;
    }
    return siteUrl;
  }

  async function openSourceUrl() {
    if (!sourceUrl) return;
    try {
      await openShell(sourceUrl);
    } catch (e) {
      console.warn("[cookies] failed to open source url", e);
    }
  }

  function keyFor(slug: string): string {
    return `${bucket.domain}__${slug}`;
  }

  function isInteractiveTarget(target: EventTarget | null): boolean {
    return target instanceof HTMLElement
      && !!target.closest("button,input,label,a,textarea,select");
  }

  function toggleAccountSelection(slug: string) {
    if (!onToggleSelection) return;
    onToggleSelection(bucket.domain, slug, !selected[keyFor(slug)]);
  }

  function handleCardClick(event: MouseEvent) {
    if (!primaryAccount || isInteractiveTarget(event.target)) return;
    toggleAccountSelection(primaryAccount.slug);
  }

  function handleCardKeydown(event: KeyboardEvent) {
    if (!primaryAccount || isInteractiveTarget(event.target)) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    toggleAccountSelection(primaryAccount.slug);
  }

  function handleExtraAccountClick(event: MouseEvent, slug: string) {
    event.stopPropagation();
    if (isInteractiveTarget(event.target)) return;
    toggleAccountSelection(slug);
  }

  function handleExtraAccountKeydown(event: KeyboardEvent, slug: string) {
    if (isInteractiveTarget(event.target)) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    toggleAccountSelection(slug);
  }
</script>

<article
  class="bucket-card"
  class:disabled-bucket={!bucketEnabled}
  class:selectable={!!onToggleSelection && !!primaryAccount}
  class:selected={!!primaryAccount && !!selected[keyFor(primaryAccount.slug)]}
  data-status={status}
  role={onToggleSelection && primaryAccount ? "button" : undefined}
  tabindex={onToggleSelection && primaryAccount ? 0 : undefined}
  onclick={handleCardClick}
  onkeydown={handleCardKeydown}
>
  <PlatformLogo kind={bucket.platform_kind as never} domain={bucket.domain} size={40} />

  <div class="meta">
    <div class="top-row">
      {#if isEditing}
        <input
          bind:this={inputRef}
          class="input alias-input"
          bind:value={editValue}
          onkeydown={onAliasKey}
          onblur={commitEdit}
          aria-label={$t("settings.cookies.alias_aria") as string}
        />
      {:else}
        <button
          type="button"
          class="alias-display"
          onclick={startEdit}
          aria-label={$t("settings.cookies.alias_edit_aria") as string}
        >
          <span class="alias-text">{primaryAccount?.alias ?? bucket.domain}</span>
        </button>
      {/if}
      {#if onToggleEnabled}
        <label class="bucket-enabled-toggle" title={$t(bucketEnabled ? "settings.cookies.bucket_on_hint" : "settings.cookies.bucket_off_hint") as string}>
          <input
            type="checkbox"
                  class="checkbox"
            checked={bucketEnabled}
            onchange={(e) => onToggleEnabled?.(bucket.domain, e.currentTarget.checked)}
          />
          <span>{$t(bucketEnabled ? "settings.cookies.bucket_on" : "settings.cookies.bucket_off")}</span>
        </label>
      {/if}
    </div>

    <p class="platform-line">
      <span class="platform-name">{platformDisplayName(bucket.platform_kind, bucket.domain)}</span>
      <span class="domain">{bucket.domain}</span>
      {#if primaryAccount}
        <span class="count">{$t("settings.cookies.count_cookies", { count: String(primaryAccount.cookie_count) })}</span>
      {/if}
    </p>

    {#if sourceUrl}
      <p class="source-line">
        <span class="source-label">{$t("settings.cookies.captured_from")}</span>
        <button type="button" class="source-link" onclick={openSourceUrl} title={sourceUrl}>
          {sourceUrl}
        </button>
      </p>
    {/if}

    {#if primaryAccount}
      <p class="time-line">
        <span>{fmtAgo(primaryAccount.captured_at_ms)}</span>
        {#if primaryAccount.source_label}
          <span class="via">{$t("settings.cookies.via_label", { label: primaryAccount.source_label })}</span>
        {/if}
        {#if primaryHealth && primaryHealth.status !== "fresh"}
          {#if primaryHealth.status === "expired"}
            <span class="expiry expired">{$t("settings.cookies.expired")}</span>
          {:else}
            <span class="expiry stale">{$t("settings.cookies.expires_in", { days: String(primaryHealth.expires_in_days) })}</span>
          {/if}
        {/if}
      </p>
    {/if}

    {#if primaryAccount}
      <div class="actions">
        {#if onToggleSelection}
          <label class="select-account">
            <input
              type="checkbox"
                  class="checkbox"
              checked={!!selected[keyFor(primaryAccount.slug)]}
              onchange={(e) => onToggleSelection?.(bucket.domain, primaryAccount.slug, e.currentTarget.checked)}
            />
          </label>
        {/if}
        <button type="button" class="btn btn-ghost btn-sm" onclick={() => onView(bucket.domain, primaryAccount.slug)}>
          {$t("settings.cookies.action_view")}
        </button>
        <button type="button" class="btn btn-ghost btn-sm" onclick={() => onExport(bucket.domain, primaryAccount.slug)}>
          {$t("settings.cookies.action_export")}
        </button>
        <button type="button" class="btn btn-ghost btn-sm" onclick={() => startEdit()}>
          {$t("settings.cookies.action_rename")}
        </button>
        {#if onTest}
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            disabled={testing[`${bucket.domain}__${primaryAccount.slug}`]}
            onclick={() => onTest?.(bucket.domain, primaryAccount.slug)}
          >
            {testing[`${bucket.domain}__${primaryAccount.slug}`]
              ? $t("settings.cookies.test_running")
              : $t("settings.cookies.action_test")}
          </button>
        {/if}
        <button type="button" class="btn btn-ghost btn-sm danger" onclick={() => onClear(bucket.domain, primaryAccount.slug)}>
          {$t("settings.cookies.action_clear")}
        </button>
      </div>
    {/if}

    {#if extraAccounts.length > 0}
      <ul class="extra-accounts">
        {#each extraAccounts as account (account.slug)}
          <li
            class="extra-account"
            class:selectable={!!onToggleSelection}
            class:selected={!!selected[keyFor(account.slug)]}
            role={onToggleSelection ? "button" : undefined}
            tabindex={onToggleSelection ? 0 : undefined}
            onclick={(e) => handleExtraAccountClick(e, account.slug)}
            onkeydown={(e) => handleExtraAccountKeydown(e, account.slug)}
          >
            {#if onToggleSelection}
              <label class="select-extra">
                <input
                  type="checkbox"
                  class="checkbox"
                  checked={!!selected[keyFor(account.slug)]}
                  onchange={(e) => onToggleSelection?.(bucket.domain, account.slug, e.currentTarget.checked)}
                />
              </label>
            {/if}
            <span class="extra-alias">{account.alias}</span>
            <span class="extra-count">{$t("settings.cookies.count_cookies", { count: String(account.cookie_count) })}</span>
            <div class="extra-actions">
              <button type="button" class="btn btn-icon btn-sm" onclick={() => onView(bucket.domain, account.slug)} aria-label={$t("settings.cookies.action_view") as string}>
                <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>
              </button>
              <button type="button" class="btn btn-icon btn-sm" onclick={() => onExport(bucket.domain, account.slug)} aria-label={$t("settings.cookies.action_export") as string}>
                <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
              </button>
              <button type="button" class="btn btn-icon btn-sm danger" onclick={() => onClear(bucket.domain, account.slug)} aria-label={$t("settings.cookies.action_clear") as string}>
                <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if onAddAccount && primaryAccount}
      <button type="button" class="btn btn-ghost btn-sm add-account" onclick={() => onAddAccount(bucket.domain)}>
        {$t("settings.cookies.add_account_label")}
      </button>
    {/if}
  </div>

  <div class="status-dot" data-state={status} title={statusLabel} aria-label={statusLabel}></div>
</article>

<style>
  .bucket-card {
    display: grid;
    grid-template-columns: 40px minmax(0, 1fr) 10px;
    gap: var(--space-3) var(--space-5);
    padding: var(--space-4) var(--space-3) var(--space-4) 0;
    border-bottom: var(--hairline) solid var(--separator);
  }

  .selectable {
    cursor: pointer;
  }

  .bucket-card.selected,
  .extra-account.selected {
    background: var(--accent-soft);
  }

  .meta {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .disabled-bucket .meta > :not(.top-row) {
    opacity: 0.6;
  }

  .top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .alias-display {
    min-width: 0;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text);
    cursor: text;
  }

  .alias-text {
    display: block;
    overflow: hidden;
    font-family: var(--font-display);
    font-size: var(--text-lg);
    font-weight: 700;
    letter-spacing: var(--track-tight);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .alias-input {
    max-width: 280px;
  }

  .bucket-enabled-toggle {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-sm);
    cursor: pointer;
  }

  .platform-line,
  .time-line,
  .source-line {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-4);
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-sm);
    line-height: 1.5;
  }

  .platform-name {
    color: var(--text);
  }

  .domain,
  .source-link {
    font-family: var(--font-mono);
  }

  .source-link {
    max-width: 100%;
    overflow: hidden;
    padding: 0;
    border: 0;
    background: none;
    color: var(--accent-hi);
    font-size: inherit;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
  }

  .expiry {
    font-weight: 600;
  }

  .stale {
    color: var(--warning);
  }

  .expired,
  .danger {
    color: var(--danger);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
    margin-top: var(--space-2);
  }

  .select-account {
    display: flex;
    margin-inline-end: var(--space-2);
  }

  .actions .btn {
    margin-inline-start: calc(-1 * var(--space-1));
  }

  .status-dot {
    width: 10px;
    height: 10px;
    margin-top: 7px;
    border-radius: 50%;
    background: var(--text-muted);
  }

  .status-dot[data-state="fresh"] {
    background: var(--success);
  }

  .status-dot[data-state="aging"] {
    background: var(--warning);
  }

  .status-dot[data-state="stale"] {
    background: var(--danger);
  }

  .extra-accounts {
    margin: var(--space-2) 0 0;
    padding: 0;
    list-style: none;
  }

  .extra-account {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding-block: 2px;
    border-top: var(--hairline) solid var(--separator);
    font-size: var(--text-sm);
  }

  .select-extra {
    display: flex;
  }

  .extra-alias {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .extra-count {
    color: var(--text-muted);
  }

  .extra-actions {
    display: flex;
  }

  .add-account {
    align-self: flex-start;
    margin-inline-start: calc(-1 * var(--space-2));
  }
</style>
