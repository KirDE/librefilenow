<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { toBody } from "$lib/to-body";
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { open as openShell } from "@tauri-apps/plugin-shell";
  import { save as saveDialog } from "@tauri-apps/plugin-dialog";
  import { t } from "$lib/i18n";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import { getSettings, updateSettings } from "$lib/stores/settings-store.svelte";
  import CookieBucketCard from "$lib/components/cookies/CookieBucketCard.svelte";
  import CookieImportMenu from "$lib/components/cookies/CookieImportMenu.svelte";
  import CookieContentModal from "$lib/components/cookies/CookieContentModal.svelte";
  import CookiePasteModal from "$lib/components/cookies/CookiePasteModal.svelte";
  import BilibiliQrLogin from "$lib/components/cookies/BilibiliQrLogin.svelte";

  type Account = {
    slug: string;
    alias: string;
    source_url: string | null;
    source_label: string | null;
    captured_at_ms: number;
    cookie_count: number;
    last_used_at_ms: number | null;
  };
  type BucketEntry = { platform_kind: string; enabled?: boolean; accounts: Account[] };
  type Registry = { buckets: Record<string, BucketEntry> };
  type ListResponse = { registry: Registry; cookies_dir: string };
  type ImportResponse = {
    buckets_written: Array<{ domain: string; cookie_count: number; platform_kind: string }>;
  };

  type HealthItem = {
    domain: string;
    slug: string;
    status: string;
    age_days: number;
    expires_in_days: number;
    cookie_count: number;
  };
  type HealthResponse = { items: HealthItem[]; fresh_days: number; expire_days: number };

  let registry = $state<Registry>({ buckets: {} });
  let healthByKey = $state<Record<string, HealthItem>>({});

  function healthKey(domain: string, slug: string): string {
    return `${domain}__${slug}`;
  }

  function bucketHealth(domain: string): Record<string, HealthItem> {
    const out: Record<string, HealthItem> = {};
    for (const [k, v] of Object.entries(healthByKey)) {
      if (v.domain === domain) out[v.slug] = v;
    }
    return out;
  }

  let testing = $state<Record<string, boolean>>({});
  let selectedCookies = $state<Record<string, boolean>>({});

  function cookieTestUrl(domain: string, platformKind: string | undefined): string {
    if (platformKind === "bilibili") return "https://www.bilibili.com/video/BV1xx411c7mu";
    if (platformKind === "youtube" || platformKind === "youtube_music") {
      return "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
    }
    if (platformKind === "twitch") return "https://www.twitch.tv/videos/1";
    return `https://${domain}`;
  }

  async function handleTest(domain: string, slug: string) {
    const bucket = registry.buckets[domain];
    const url = cookieTestUrl(domain, bucket?.platform_kind);
    const key = healthKey(domain, slug);
    testing = { ...testing, [key]: true };
    try {
      const res = await invoke<{ ok: boolean; message: string }>("cookies_test", {
        request: { url, slug },
      });
      if (res.ok) {
        showToast("success", $t("settings.cookies.test_ok") as string);
      } else {
        showToast(
          "error",
          ($t("settings.cookies.test_fail", { msg: res.message }) as string) || res.message,
        );
      }
    } catch (e) {
      showToast("error", String(e));
    } finally {
      testing = { ...testing, [key]: false };
    }
  }

  let settings = $derived(getSettings());
  let managedOnly = $derived(settings?.download.always_use_managed_cookies ?? true);

  async function toggleManagedOnly() {
    await updateSettings({
      download: { always_use_managed_cookies: !managedOnly },
    });
  }
  let cookiesDir = $state("");
  let loading = $state(true);
  let pasteOpen = $state(false);
  let genericDomain = $state("");
  let genericFormOpen = $state(false);

  let viewOpen = $state(false);
  let viewDomain = $state("");
  let viewSlug = $state("");
  let viewContent = $state("");
  let viewPath = $state("");

  let confirmClearOpen = $state(false);
  let confirmDomain = $state("");
  let confirmSlug = $state("");
  let confirmBulkClearOpen = $state(false);

  let addAccountOpen = $state(false);
  let addAccountDomain = $state("");
  let bilibiliQrOpen = $state(false);

  let bucketList = $derived(
    Object.entries(registry.buckets)
      .map(([domain, b]) => ({ domain, ...b }))
      .sort((a, b) => {
        const aTime = a.accounts[0]?.captured_at_ms ?? 0;
        const bTime = b.accounts[0]?.captured_at_ms ?? 0;
        return bTime - aTime;
      }),
  );
  let selectedCookieItems = $derived.by(() => {
    const items: Array<{ domain: string; slug: string; alias: string }> = [];
    for (const [domain, bucket] of Object.entries(registry.buckets)) {
      for (const account of bucket.accounts) {
        if (selectedCookies[healthKey(domain, account.slug)]) {
          items.push({ domain, slug: account.slug, alias: account.alias });
        }
      }
    }
    return items;
  });
  let selectedCount = $derived(selectedCookieItems.length);

  async function reload() {
    loading = true;
    try {
      const res = await invoke<ListResponse>("cookies_list");
      registry = res.registry;
      cookiesDir = res.cookies_dir;
      const validSelected: Record<string, boolean> = {};
      for (const [domain, bucket] of Object.entries(res.registry.buckets)) {
        for (const account of bucket.accounts) {
          const key = healthKey(domain, account.slug);
          if (selectedCookies[key]) validSelected[key] = true;
        }
      }
      selectedCookies = validSelected;
      try {
        const h = await invoke<HealthResponse>("cookies_health");
        const map: Record<string, HealthItem> = {};
        for (const item of h.items) map[healthKey(item.domain, item.slug)] = item;
        healthByKey = map;
      } catch {
        healthByKey = {};
      }
    } catch (e) {
      showToast("error", String(e));
    } finally {
      loading = false;
    }
  }

  async function importContent(content: string, sourceUrl: string, alias: string, label: string) {
    try {
      const res = await invoke<ImportResponse>("cookies_import", {
        request: {
          content,
          source_url: sourceUrl || null,
          source_label: label,
          alias: alias || null,
        },
      });
      const total = res.buckets_written.reduce((s, b) => s + b.cookie_count, 0);
      showToast(
        "success",
        ($t("settings.cookies.import_success", {
          buckets: String(res.buckets_written.length),
          cookies: String(total),
        }) as string) ?? `Imported ${total} cookies`,
      );
      pasteOpen = false;
      await reload();
    } catch (e) {
      showToast("error", String(e));
    }
  }

  async function handleImportFile(path: string) {
    try {
      const res = await invoke<ImportResponse>("cookies_import_file", {
        request: { path, alias: null },
      });
      const total = res.buckets_written.reduce((s, b) => s + b.cookie_count, 0);
      showToast(
        "success",
        ($t("settings.cookies.import_success", {
          buckets: String(res.buckets_written.length),
          cookies: String(total),
        }) as string) ?? `Imported ${total} cookies`,
      );
      await reload();
    } catch (e) {
      showToast("error", String(e));
    }
  }

  async function handleImportPasteContent(content: string, sourceUrl: string, alias: string) {
    await importContent(content, sourceUrl, alias, "Paste import");
  }

  async function handleView(domain: string, slug: string) {
    try {
      const res = await invoke<{ content: string; path: string }>("cookies_read", {
        request: { domain, slug },
      });
      viewContent = res.content;
      viewPath = res.path;
      viewDomain = domain;
      viewSlug = slug;
      viewOpen = true;
    } catch (e) {
      showToast("error", String(e));
    }
  }

  async function handleExport(domain: string, slug: string) {
    try {
      const saved = await saveDialog({
        title: $t("settings.cookies.export_dialog_title") as string,
        defaultPath: `${domain}-cookies.txt`,
        filters: [{ name: "Netscape Cookies", extensions: ["txt"] }],
      });
      if (saved && typeof saved === "string") {
        await invoke("cookies_export_to", {
          request: { domain, slug, destination_path: saved },
        });
        showToast("success", $t("settings.cookies.export_done") as string);
      }
    } catch (e) {
      showToast("error", String(e));
    }
  }

  async function handleRename(domain: string, slug: string, newAlias: string) {
    try {
      await invoke("cookies_rename", { request: { domain, slug, new_alias: newAlias } });
      await reload();
    } catch (e) {
      showToast("error", String(e));
    }
  }

  async function handleToggleBucketEnabled(domain: string, enabled: boolean) {
    try {
      await invoke("cookies_set_bucket_enabled", { request: { domain, enabled } });
      await reload();
    } catch (e) {
      showToast("error", String(e));
    }
  }

  function askClear(domain: string, slug: string) {
    confirmDomain = domain;
    confirmSlug = slug;
    confirmClearOpen = true;
  }

  function toggleCookieSelection(domain: string, slug: string, checked: boolean) {
    const key = healthKey(domain, slug);
    if (checked) {
      selectedCookies = { ...selectedCookies, [key]: true };
      return;
    }
    const next = { ...selectedCookies };
    delete next[key];
    selectedCookies = next;
  }

  function selectAllCookies() {
    const next: Record<string, boolean> = {};
    for (const bucket of bucketList) {
      for (const account of bucket.accounts) {
        next[healthKey(bucket.domain, account.slug)] = true;
      }
    }
    selectedCookies = next;
  }

  function clearCookieSelection() {
    selectedCookies = {};
  }

  function askBulkClear() {
    if (selectedCount === 0) return;
    confirmBulkClearOpen = true;
  }

  function openAddAccount(domain: string) {
    addAccountDomain = domain;
    if (domain === "bilibili.com") {
      bilibiliQrOpen = true;
      return;
    }
    addAccountOpen = true;
  }

  async function handleBilibiliQrSuccess(slug: string, uname: string) {
    bilibiliQrOpen = false;
    showToast(
      "success",
      ($t("settings.cookies.bilibili.login_qr_success", { uname }) as string) ||
        `Signed in as ${uname}`,
    );
    await reload();
    const _ = slug;
  }

  let bilibiliWebviewLoading = $state(false);
  async function startBilibiliWebviewLogin() {
    if (bilibiliWebviewLoading) return;
    bilibiliWebviewLoading = true;
    try {
      const res = await invoke<{ slug: string; uname: string; mid: number; is_vip: boolean }>(
        "bilibili_webview_login",
      );
      showToast(
        "success",
        ($t("settings.cookies.bilibili.login_qr_success", { uname: res.uname }) as string) ||
          `Signed in as ${res.uname}`,
      );
      await reload();
    } catch (e) {
      const key = typeof e === "string" ? e : "errors.bilibili.network_failed";
      showToast("error", ($t(key) as string) || String(e));
    } finally {
      bilibiliWebviewLoading = false;
    }
  }

  type BilibiliImportedItem = { url: string; title: string };
  type BilibiliImportResult = { total: number; items: BilibiliImportedItem[] };

  function bilibiliAccountSlug(): string | null {
    const bucket = registry.buckets["bilibili.com"];
    if (!bucket) return null;
    const real = bucket.accounts.find((a) => !a.slug.startsWith("_") && a.cookie_count > 0);
    if (real) return real.slug;
    const imported = bucket.accounts.find((a) => a.slug === "_default" && a.cookie_count > 0);
    return imported?.slug ?? null;
  }

  async function enqueueImportedUrls(items: BilibiliImportedItem[]) {
    const settings = getSettings();
    const outDir = settings?.download?.default_output_dir ?? "";
    for (const it of items) {
      try {
        await invoke("download_from_url", {
          url: it.url,
          outputDir: outDir,
          downloadMode: null,
          quality: null,
          formatId: null,
          referer: "https://www.bilibili.com",
          cookieSlug: null,
          timeRange: null,
          playlistItems: null,
          torrentFiles: null,
          scheduledAt: null,
          stopAt: null,
        });
      } catch (e) {
        console.warn("[bilibili import] enqueue failed", it.url, e);
      }
    }
  }

  async function importBilibiliWatchLater() {
    const slug = bilibiliAccountSlug();
    if (!slug) {
      showToast("error", $t("settings.cookies.bilibili.import_no_account") as string);
      return;
    }
    try {
      const res = await invoke<BilibiliImportResult>("bilibili_import_watch_later", { slug });
      showToast(
        "success",
        ($t("settings.cookies.bilibili.import_done", { count: String(res.items.length) }) as string) ??
          `Queued ${res.items.length} items`,
      );
      await enqueueImportedUrls(res.items);
    } catch (e) {
      showToast("error", typeof e === "string" ? ($t(e) as string) || e : String(e));
    }
  }

  async function importBilibiliHistory() {
    const slug = bilibiliAccountSlug();
    if (!slug) {
      showToast("error", $t("settings.cookies.bilibili.import_no_account") as string);
      return;
    }
    try {
      const res = await invoke<BilibiliImportResult>("bilibili_import_history", { slug });
      showToast(
        "success",
        ($t("settings.cookies.bilibili.import_done", { count: String(res.items.length) }) as string) ??
          `Queued ${res.items.length} items`,
      );
      await enqueueImportedUrls(res.items);
    } catch (e) {
      showToast("error", typeof e === "string" ? ($t(e) as string) || e : String(e));
    }
  }

  async function submitAddAccount(content: string, sourceUrl: string, alias: string) {
    try {
      const res = await invoke<{ slug: string; cookie_count: number }>("cookies_add_account", {
        request: {
          domain: addAccountDomain,
          alias: alias || "Conta",
          content,
          source_url: sourceUrl || null,
        },
      });
      showToast(
        "success",
        ($t("settings.cookies.add_account_success", {
          slug: res.slug,
          count: String(res.cookie_count),
        }) as string) ?? `Account added (${res.slug})`,
      );
      addAccountOpen = false;
      await reload();
    } catch (e) {
      showToast("error", String(e));
    }
  }

  async function confirmClear() {
    try {
      await invoke("cookies_clear", { request: { domain: confirmDomain, slug: confirmSlug } });
      confirmClearOpen = false;
      await reload();
      showToast("success", $t("settings.cookies.cleared_toast") as string);
    } catch (e) {
      showToast("error", String(e));
    }
  }

  async function confirmBulkClear() {
    const items = selectedCookieItems.map(({ domain, slug }) => ({ domain, slug }));
    if (items.length === 0) {
      confirmBulkClearOpen = false;
      return;
    }
    try {
      const res = await invoke<{ ok: boolean; cleared: number }>("cookies_clear_batch", {
        request: { items },
      });
      confirmBulkClearOpen = false;
      clearCookieSelection();
      await reload();
      showToast(
        "success",
        `${$t("settings.cookies.cleared_toast") as string} (${res.cleared})`,
      );
    } catch (e) {
      showToast("error", String(e));
    }
  }

  async function openCookiesDir() {
    if (!cookiesDir) return;
    try {
      await openShell(cookiesDir);
    } catch (e) {
      console.warn("[cookies] open dir failed", e);
    }
  }

  function showExtensionHint() {
    showToast(
      "info",
      $t("settings.cookies.hint_use_extension") as string,
    );
  }

  onMount(() => {
    void reload();
  });
</script>

<section class="section">
  <header class="section-head">
    <p class="section-intro">{$t("settings.cookies.intro")}</p>
    <div class="head-actions">
      <button type="button" class="btn" onclick={showExtensionHint}>
        {$t("settings.cookies.capture_via_extension")}
      </button>
      <button type="button" class="btn btn-ghost" onclick={openCookiesDir} disabled={!cookiesDir}>
        {$t("settings.cookies.open_folder")}
      </button>
      <CookieImportMenu
        onImportFile={handleImportFile}
        onImportPaste={() => pasteOpen = true}
      />
    </div>
    {#if cookiesDir}
      <p class="dir-hint" title={cookiesDir}>
        <span>{$t("settings.cookies.dir_label")}</span>
        <code>{cookiesDir}</code>
      </p>
    {/if}

    <label class="managed-toggle">
      <input
        type="checkbox"
        class="checkbox"
        checked={managedOnly}
        onchange={toggleManagedOnly}
      />
      <div class="managed-toggle-text">
        <span class="managed-toggle-title">{$t("settings.cookies.managed_only_title")}</span>
        <span class="managed-toggle-desc">{$t("settings.cookies.managed_only_desc")}</span>
      </div>
    </label>
  </header>

  {#if bucketList.length > 0}
    <div class="bulk-bar">
      <div class="bulk-info">
        <span>{$t("settings.cookies.selected", { count: selectedCount })}</span>
      </div>
      <div class="bulk-actions">
        <button type="button" class="btn btn-ghost" onclick={selectAllCookies}>
          {$t("settings.cookies.select_all")}
        </button>
        <button type="button" class="btn btn-ghost" onclick={clearCookieSelection} disabled={selectedCount === 0}>
          {$t("settings.cookies.select_none")}
        </button>
        <button type="button" class="btn btn-destructive" onclick={askBulkClear} disabled={selectedCount === 0}>
          {$t("settings.cookies.confirm_clear_action")}
        </button>
      </div>
    </div>
  {/if}

  {#if loading}
    <div class="loading">
      {#each Array(3) as _, i (i)}
        <div class="skel"></div>
      {/each}
    </div>
  {:else if bucketList.length === 0}
    <div class="empty-state">
      <h3>{$t("settings.cookies.empty_title")}</h3>
      <p>{$t("settings.cookies.empty_body")}</p>
    </div>
  {:else}
    <div class="buckets">
      {#each bucketList as bucket (bucket.domain)}
        <CookieBucketCard
          {bucket}
          health={bucketHealth(bucket.domain)}
          testing={testing}
          onView={handleView}
          onExport={handleExport}
          onRename={handleRename}
          onClear={askClear}
          onAddAccount={openAddAccount}
          onTest={handleTest}
          onToggleEnabled={handleToggleBucketEnabled}
          selected={selectedCookies}
          onToggleSelection={toggleCookieSelection}
        />
        {#if bucket.domain === "bilibili.com"}
          {#if bucket.accounts.some((a) => !a.slug.startsWith("_") && a.cookie_count > 0)}
            <div class="bilibili-importers">
              <button type="button" class="btn btn-sm" onclick={importBilibiliWatchLater}>
                {$t("settings.cookies.bilibili.import_watch_later")}
              </button>
              <button type="button" class="btn btn-sm" onclick={importBilibiliHistory}>
                {$t("settings.cookies.bilibili.import_history")}
              </button>
            </div>
          {:else}
            <div class="bilibili-importers">
              <button type="button" class="btn btn-sm" onclick={startBilibiliWebviewLogin} disabled={bilibiliWebviewLoading}>
                {bilibiliWebviewLoading
                  ? $t("settings.cookies.bilibili.login_webview_loading")
                  : $t("settings.cookies.bilibili.login_webview_btn")}
              </button>
            </div>
          {/if}
        {/if}
      {/each}
    </div>
  {/if}

  <div class="add-generic">
    {#if !genericFormOpen}
      <button type="button" class="btn" onclick={() => genericFormOpen = true}>
        {$t("settings.cookies.add_generic_title")}
      </button>
      <p class="add-hint">{$t("settings.cookies.add_generic_hint")}</p>
    {:else}
      <div class="add-form">
        <input
          type="text"
          class="input"
          placeholder={$t("settings.cookies.add_generic_placeholder") as string}
          bind:value={genericDomain}
        />
        <button
          type="button"
          class="btn"
          onclick={() => { genericFormOpen = false; pasteOpen = true; }}
          disabled={!genericDomain.trim()}
        >
          {$t("settings.cookies.add_generic_paste")}
        </button>
        <button type="button" class="btn btn-ghost" onclick={() => { genericFormOpen = false; genericDomain = ""; }}>
          {$t("settings.cookies.add_generic_cancel")}
        </button>
      </div>
    {/if}
  </div>
</section>

<CookieContentModal
  open={viewOpen}
  domain={viewDomain}
  slug={viewSlug}
  content={viewContent}
  path={viewPath}
  onClose={() => viewOpen = false}
/>

<CookiePasteModal
  open={pasteOpen}
  onSubmit={handleImportPasteContent}
  onClose={() => pasteOpen = false}
/>

<CookiePasteModal
  open={addAccountOpen}
  onSubmit={submitAddAccount}
  onClose={() => addAccountOpen = false}
/>

<BilibiliQrLogin
  open={bilibiliQrOpen}
  onClose={() => (bilibiliQrOpen = false)}
  onSuccess={handleBilibiliQrSuccess}
/>

{#if confirmClearOpen}
  <div class="cookie-overlay" use:toBody onclick={(e) => { if (e.target === e.currentTarget) confirmClearOpen = false; }} role="presentation">
    <div class="sheet confirm" role="dialog" aria-modal="true" aria-label={$t("settings.cookies.confirm_clear_title") as string}>
      <h3 class="sheet-title">{$t("settings.cookies.confirm_clear_title")}</h3>
      <p>{$t("settings.cookies.confirm_clear_body", { domain: confirmDomain })}</p>
      <div class="confirm-actions">
        <button type="button" class="btn" onclick={() => confirmClearOpen = false}>
          {$t("settings.cookies.confirm_clear_cancel")}
        </button>
        <button type="button" class="btn btn-destructive" onclick={confirmClear}>
          {$t("settings.cookies.confirm_clear_action")}
        </button>
      </div>
    </div>
  </div>
{/if}

{#if confirmBulkClearOpen}
  <div class="cookie-overlay" use:toBody onclick={(e) => { if (e.target === e.currentTarget) confirmBulkClearOpen = false; }} role="presentation">
    <div class="sheet confirm" role="dialog" aria-modal="true" aria-label={$t("settings.cookies.confirm_clear_title") as string}>
      <h3 class="sheet-title">{$t("settings.cookies.confirm_clear_title")}</h3>
      <p>
        {$t("settings.cookies.confirm_bulk_body", { count: selectedCount })}
      </p>
      <div class="confirm-actions">
        <button type="button" class="btn" onclick={() => confirmBulkClearOpen = false}>
          {$t("settings.cookies.confirm_clear_cancel")}
        </button>
        <button type="button" class="btn btn-destructive" onclick={confirmBulkClear}>
          {$t("settings.cookies.confirm_clear_action")}
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .section {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
  }

  .section-head {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  .section-intro {
    margin: 0;
    max-width: 66ch;
    font-size: var(--text-base);
    line-height: 1.5;
  }

  .head-actions,
  .add-form,
  .bilibili-importers {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .dir-hint {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-sm);
  }

  .dir-hint code {
    font-family: var(--font-mono);
    color: var(--text);
    overflow-wrap: anywhere;
  }

  .managed-toggle {
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
    padding-block: var(--space-4);
    border-block: var(--hairline) solid var(--separator);
    cursor: pointer;
  }

  .managed-toggle input {
    flex: none;
    margin-top: 2px;
  }

  .managed-toggle-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .managed-toggle-title {
    font-size: var(--text-base);
    font-weight: 600;
  }

  .managed-toggle-desc {
    max-width: 66ch;
    color: var(--text-muted);
    font-size: var(--text-sm);
    line-height: 1.45;
  }

  .bulk-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-4);
    font-size: var(--text-base);
  }

  .bulk-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .loading {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .skel {
    height: 92px;
    border-radius: var(--radius-md);
    background: var(--surface-hi);
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    align-items: flex-start;
    padding: var(--space-5) 0;
    text-align: start;
  }

  .empty-state h3 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--text-xl);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  .empty-state p,
  .add-hint {
    margin: 0;
    max-width: 60ch;
    color: var(--text-muted);
    font-size: var(--text-base);
    line-height: 1.5;
  }

  .buckets {
    display: flex;
    flex-direction: column;
    border-top: 3px solid var(--text);
  }

  .bilibili-importers {
    padding: 0 0 var(--space-4) 60px;
  }

  .add-generic {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
  }

  .add-form {
    width: 100%;
  }

  .add-form .input {
    flex: 1;
    min-width: 200px;
  }

  :global(.cookie-overlay) {
    position: fixed;
    inset: 0;
    z-index: 1000;
    display: grid;
    place-items: center;
    padding: var(--space-4);
    background: var(--dialog-backdrop);
  }

  .confirm {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: min(420px, 100%);
    padding: var(--space-5);
  }

  .confirm p {
    margin: 0;
    font-size: var(--text-base);
    line-height: 1.5;
  }

  .confirm-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
</style>
