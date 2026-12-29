<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { page } from "$app/stores";
  import { invoke } from "@tauri-apps/api/core";
  import { pluginInvoke } from "$lib/plugin-invoke";
  import { listen } from "@tauri-apps/api/event";
  import { open } from "@tauri-apps/plugin-dialog";
  import CourseCard from "$components/hotmart/CourseCard.svelte";
  import CourseSectionsDialog from "$components/hotmart/CourseSectionsDialog.svelte";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import { getDownloads } from "$lib/stores/download-store.svelte";
  import { getSettings } from "$lib/stores/settings-store.svelte";
  import { t } from "$lib/i18n";

  let downloads = $derived(getDownloads());

  type PlatformConfig = {
    id: string;
    name: string;
    color: string;
    icon: string;
    login_methods: LoginMethod[];
    commands: { check_session: string; logout: string; list: string; refresh: string; download: string; cancel?: string; search?: string; curriculum?: string };
    features: { captcha_event?: string; has_search?: boolean; download_arg_name?: string; list_returns_key?: string; item_subtitle_field?: string; session_display?: string; string_ids?: boolean };
  };

  type LoginMethod = {
    method_type: string;
    command: string;
    extra_fields: { key: string; label: string; placeholder: string; field_type: string }[];
  };

  let platformId = $derived($page.params.platform);
  let config = $state<PlatformConfig | null>(null);
  let configError = $state("");

  let email = $state("");
  let password = $state("");
  let token = $state("");
  let cookiesText = $state("");
  let extraFields: Record<string, string> = $state({});
  let loginTabIndex = $state(0);
  let loading = $state(false);
  let error = $state("");
  let captchaWarning = $state(false);
  let otpSent = $state(false);
  let otpCode = $state("");

  type CookieAccount = { slug: string; alias?: string; captured_at_ms: number; last_used_at_ms?: number | null };
  let cookieAccounts = $state<CookieAccount[]>([]);
  let cookieDomain = $state("");
  let usingSavedCookies = $state(false);

  let checking = $state(true);
  let loggedIn = $state(false);
  let sessionEmail = $state("");
  let sessionNotice = $state<"" | "expired" | "unreachable">("");
  let sessionNoticeDetail = $state("");

  function errorMessage(e: unknown): string {
    if (typeof e === "string") return e;
    if (e instanceof Error) return e.message;
    if (e && typeof e === "object" && "message" in e && typeof e.message === "string") return e.message;
    return String(e);
  }

  function isMissingCommand(msg: string): boolean {
    const lower = msg.toLowerCase();
    return (
      lower.startsWith("err_plugin_outdated") ||
      lower.includes("unknown command") ||
      (lower.includes("command") && lower.includes("not found")) ||
      lower.includes("no handler")
    );
  }

  let items: any[] = $state([]);
  let loadingItems = $state(false);
  let itemsError = $state("");

  let searchQuery = $state("");

  const ITEMS_PER_PAGE = 12;
  let currentPage = $state(1);

  let filteredItems = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) => getItemName(it).toLowerCase().includes(q));
  });
  let totalPages = $derived(Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE)));
  let paginatedItems = $derived(
    filteredItems.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)
  );

  let pageNumbers = $derived((): number[] => {
    const pages: number[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push(-1);
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (currentPage < totalPages - 2) pages.push(-1);
      pages.push(totalPages);
    }
    return pages;
  });

  let currentMethod = $derived(config?.login_methods[loginTabIndex] ?? null);

  function hashCode(s: string): number {
    let hash = 0;
    for (let i = 0; i < s.length; i++) {
      hash = ((hash << 5) - hash + s.charCodeAt(i)) | 0;
    }
    return Math.abs(hash);
  }

  function getItemId(item: any): string | number {
    if (item.id != null && item.id !== "") {
      if (typeof item.id === "number") return item.id;
      return String(item.id);
    }
    if (item.slug) return String(item.slug);
    if (item.name) return hashCode(item.name);
    return Math.random();
  }

  function getItemName(item: any): string {
    return item.name || item.title || "—";
  }

  function getItemSubtitle(item: any): string {
    if (!config?.features.item_subtitle_field) return "—";
    const field = config.features.item_subtitle_field;
    if (field === "price") {
      const p = item.price;
      if (p === null || p === undefined) return "—";
      if (p === 0) return $t("hotmart.free");
      return `R$ ${Number(p).toFixed(2).replace(".", ",")}`;
    }
    if (field === "num_published_lectures") {
      const n = item.num_published_lectures;
      return n ? `${n} lectures` : "—";
    }
    if (field === "num_courses") {
      const n = item.num_courses;
      return n ? `${n} courses` : "—";
    }
    const val = item[field];
    return val ? String(val) : "—";
  }

  function getItemImage(item: any): string | undefined {
    return item.image_url ?? item.preview_url ?? undefined;
  }

  function goToPage(p: number) {
    if (p >= 1 && p <= totalPages) currentPage = p;
  }

  $effect(() => {
    const id = platformId;
    if (!id) return;
    loadConfig(id);
  });

  function loginUrlFor(cfg: PlatformConfig): string {
    for (const m of cfg.login_methods) {
      const url = m.extra_fields?.find((f) => f.key === "url")?.placeholder;
      if (url) return url;
    }
    return `https://www.${cfg.id}.com/`;
  }

  // Cookies the browser extension (or an import) already stored for this
  // platform in the Cookie Manager, so the "Cookies" tab can reuse them
  // instead of asking for a paste (#310).
  async function loadCookieAccounts(cfg: PlatformConfig) {
    cookieAccounts = [];
    cookieDomain = "";
    if (!cfg.login_methods.some((m) => m.method_type === "cookies")) return;
    try {
      const result = await invoke<{ domain: string; accounts: CookieAccount[] }>(
        "cookies_accounts_for_url",
        { url: loginUrlFor(cfg) }
      );
      cookieDomain = result.domain;
      cookieAccounts = result.accounts.slice().sort((a, b) => {
        const lhs = a.last_used_at_ms ?? a.captured_at_ms;
        const rhs = b.last_used_at_ms ?? b.captured_at_ms;
        return rhs - lhs;
      });
    } catch {
      cookieAccounts = [];
    }
  }

  async function useSavedCookies(account: CookieAccount) {
    if (!config || !currentMethod || currentMethod.method_type !== "cookies") return;
    usingSavedCookies = true;
    error = "";
    try {
      const entries = await invoke<{ name: string; value: string; domain: string; path: string }[]>(
        "cookies_read_as_json",
        { request: { domain: cookieDomain, slug: account.slug } }
      );
      if (entries.length === 0) {
        error = $t("courses.saved_cookies_empty");
        return;
      }
      const args: Record<string, any> = currentMethod.command.includes("udemy")
        ? { cookieJson: JSON.stringify(entries) }
        : { cookies: entries };
      const result = await pluginInvoke<string>("courses", currentMethod.command, args);
      sessionEmail = result || "OK";
      loggedIn = true;
      sessionNotice = "";
      loadItems();
    } catch (e: any) {
      error = typeof e === "string" ? e : e.message ?? $t("common.error");
    } finally {
      usingSavedCookies = false;
    }
  }

  async function loadConfig(id: string) {
    checking = true;
    configError = "";
    console.log(`[courses/${id}] loading config...`);
    try {
      config = await pluginInvoke<PlatformConfig>("courses", "get_platform_config", { platform: id });
      console.log(`[courses/${id}] config loaded:`, JSON.stringify(config));
      loadCookieAccounts(config);
      if (config.features.captcha_event) {
        const evt = config.features.captcha_event;
        const unlisten = listen(evt, () => { captchaWarning = true; });
        checkSession();
        return () => { unlisten.then((fn) => fn()); };
      }
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? "";
      console.error(`[courses/${id}] get_platform_config FAILED:`, e, "| raw:", JSON.stringify(e));
      if (msg.includes("Unknown command") || msg.includes("not found") || msg.includes("No handler")) {
        configError = $t("courses.update_plugin_for_platform");
      } else {
        configError = msg || "Failed to load platform config";
      }
      checking = false;
      return;
    }
    checkSession();
  }

  async function checkSession() {
    if (!config) return;
    sessionNotice = "";
    sessionNoticeDetail = "";
    try {
      const result = await pluginInvoke<string>("courses", config.commands.check_session);
      sessionEmail = result;
      loggedIn = true;
      loadItems();
    } catch (e) {
      loggedIn = false;
      const msg = errorMessage(e);
      const lower = msg.toLowerCase();
      if (isMissingCommand(msg)) {
        configError = $t("courses.update_plugin_for_platform");
      } else if (lower.includes("session_expired")) {
        sessionNotice = "expired";
      } else if (!lower.includes("not_authenticated") && !lower.includes("not authenticated")) {
        sessionNotice = "unreachable";
        sessionNoticeDetail = msg;
      }
    } finally {
      checking = false;
    }
  }

  async function handleLogin() {
    if (!config || !currentMethod) return;
    error = "";
    captchaWarning = false;
    loading = true;

    try {
      if (currentMethod.method_type === "email_only" && otpSent) {
        const result = await pluginInvoke<string>("courses", `${platformId}_verify_otp`, { email, otpCode });
        sessionEmail = result || email;
        loggedIn = true;
        otpSent = false;
        otpCode = "";
        loadItems();
        return;
      }

      const args: Record<string, any> = {};

      if (currentMethod.method_type === "email_password") {
        args.email = email;
        args.password = password;
      } else if (currentMethod.method_type === "email_only") {
        args.email = email;
      } else if (currentMethod.method_type === "token") {
        args.token = token;
      } else if (currentMethod.method_type === "cookies") {
        if (currentMethod.command.includes("udemy")) {
          args.cookieJson = cookiesText;
        } else {
          args.cookies = cookiesText;
        }
      }

      for (const field of currentMethod.extra_fields) {
        args[field.key] = extraFields[field.key] ?? "";
      }

      const result = await pluginInvoke<string>("courses", currentMethod.command, args);

      if (typeof result === "string" && result === "otp_sent") {
        otpSent = true;
        loading = false;
        return;
      }

      sessionEmail = result || email || "OK";
      loggedIn = true;
      sessionNotice = "";
      loadItems();
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? "";
      if (msg.includes("otp_sent") || msg.includes("OTP sent") || msg.includes("verification code")) {
        otpSent = true;
        error = "";
      } else {
        error = msg || $t("common.error");
      }
    } finally {
      loading = false;
    }
  }

  async function handleBrowserLogin() {
    if (!config || !currentMethod) return;
    loading = true;
    error = "";

    try {
      const getField = (key: string) => currentMethod.extra_fields?.find((f) => f.key === key)?.placeholder || "";

      const loginUrl = getField("url");
      if (!loginUrl) {
        error = "No login URL configured for this platform";
        loading = false;
        return;
      }

      const result = await invoke<{ cookies: { name: string; value: string; domain: string; path: string }[]; finalUrl: string }>("open_auth_webview", {
        request: {
          url: loginUrl,
          title: `Login - ${config.name}`,
          cookieDomains: getField("cookie_domains").split(",").map((d: string) => d.trim()).filter(Boolean),
          successUrlContains: getField("success_url") || null,
          waitForCookie: getField("wait_for_cookie") || null,
          initializationScript: getField("init_script") || null,
        },
      });

      if (result.cookies.length > 0) {
        await pluginInvoke("courses", currentMethod.command, { cookies: result.cookies });
      }

      const email = await pluginInvoke<string>("courses", config.commands.check_session);
      loggedIn = true;
      sessionEmail = email;
      sessionNotice = "";
      loadItems();
    } catch (e: any) {
      error = typeof e === "string" ? e : e.message ?? $t("common.error");
    } finally {
      loading = false;
    }
  }

  async function handleLogout() {
    if (!config) return;
    try {
      await pluginInvoke("courses", config.commands.logout);
    } catch {}
    loggedIn = false;
    sessionEmail = "";
    items = [];
    itemsError = "";
    currentPage = 1;
    searchQuery = "";
  }

  async function loadItems() {
    if (!config) return;
    loadingItems = true;
    itemsError = "";
    try {
      items = await pluginInvoke("courses", config.commands.list);
      currentPage = 1;
    } catch (e: any) {
      itemsError = typeof e === "string" ? e : e.message ?? $t("common.error");
    } finally {
      loadingItems = false;
    }
  }

  async function handleSearch() {
    if (!config?.commands.search || !searchQuery.trim()) return;
    loadingItems = true;
    itemsError = "";
    try {
      items = await pluginInvoke("courses", config.commands.search, { query: searchQuery.trim() });
      currentPage = 1;
    } catch (e: any) {
      itemsError = typeof e === "string" ? e : e.message ?? $t("common.error");
    } finally {
      loadingItems = false;
    }
  }

  function getDownloadStatus(item: any): "idle" | "downloading" | "complete" | "error" {
    const id = Number(getItemId(item));
    const dl = downloads.get(id);
    if (!dl) return "idle";
    const s = dl.status;
    if (s === "queued" || s === "paused" || s === "seeding") return "downloading";
    return s;
  }

  function getDownloadPercent(item: any): number {
    return downloads.get(Number(getItemId(item)))?.percent ?? 0;
  }

  let sectionsCourseId = $state<number | string | null>(null);
  let sectionsCourse = $state<any>(null);

  function chooseSections(item: any) {
    sectionsCourse = item;
    sectionsCourseId = getItemId(item);
  }

  async function downloadItem(item: any, sectionIds: number[] = []) {
    if (!config) return;
    const status = getDownloadStatus(item);
    if (status === "downloading") {
      if (config.commands.cancel) {
        try {
          const id = getItemId(item);
          await pluginInvoke("courses", config.commands.cancel, { courseId: id });
          showToast("info", "Download cancelled");
        } catch (e: any) {
          showToast("error", typeof e === "string" ? e : e.message ?? "Cancel failed");
        }
      }
      return;
    }
    if (status === "complete") return;

    const appSettings = getSettings();
    let outputDir: string | null = null;

    if (appSettings?.download.always_ask_path) {
      outputDir = await open({ directory: true, title: $t("hotmart.choose_folder") }) as string | null;
      if (!outputDir) return;
    } else {
      outputDir = appSettings?.download.default_output_dir ?? null;
      if (!outputDir) {
        outputDir = await open({ directory: true, title: $t("hotmart.choose_folder") }) as string | null;
        if (!outputDir) return;
      }
    }

    const argName = config.features.download_arg_name ?? "courseJson";
    try {
      await pluginInvoke("courses", config.commands.download, {
        [argName]: JSON.stringify(item),
        outputDir,
        ...(sectionIds.length > 0 ? { sectionIds } : {}),
      });
      showToast("info", $t("toast.download_preparing"));
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e.message ?? $t("common.error");
      if (msg.includes("Unknown command") || msg.includes("not found") || msg.includes("No handler")) {
        showToast("error", $t("courses.update_plugin_for_platform"));
      } else {
        showToast("error", msg);
      }
    }
  }

  let refreshing = $state(false);

  async function refreshItems() {
    if (!config) return;
    refreshing = true;
    loadingItems = true;
    itemsError = "";
    try {
      items = await pluginInvoke("courses", config.commands.refresh);
      currentPage = 1;
    } catch (e: any) {
      itemsError = typeof e === "string" ? e : e.message ?? $t("common.error");
    } finally {
      loadingItems = false;
      refreshing = false;
    }
  }

  function handleFileUpload(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (currentMethod?.method_type === "cookies") {
        cookiesText = reader.result as string;
      } else {
        token = reader.result as string;
      }
    };
    reader.readAsText(file);
    input.value = "";
  }

  let sessionDisplay = $derived(() => {
    if (!config) return sessionEmail;
    if (config.features.session_display === "platform_name") return config.name;
    if (config.features.session_display === "site_url") return sessionEmail;
    return sessionEmail || "—";
  });
</script>

<div class="platform">
<a href="/courses" class="back-link">{$t("courses.back")}</a>

{#if configError}
  <div class="state">
    <p class="error-msg">{configError}</p>
    <a href="/courses" class="btn btn-lg">{$t("courses.back")}</a>
  </div>
{:else if checking}
  <div class="state">
    <span class="spinner"></span>
    <span class="spinner-text">{$t("hotmart.checking_session")}</span>
  </div>
{:else if loggedIn && config}
  <div class="page-logged">
    <div class="session-bar">
      <span class="session-info">
        {$t("hotmart.logged_as", { email: sessionDisplay() })}
      </span>
      <div class="session-actions">
        <div class="search-bar">
          <input
            class="input"
            type="search"
            aria-label={$t("courses.search_placeholder")}
            placeholder={$t("courses.search_placeholder")}
            bind:value={searchQuery}
            oninput={() => { currentPage = 1; }}
            onkeydown={(e) => { if (e.key === "Enter" && config?.features.has_search) handleSearch(); }}
          />
          {#if config.features.has_search}
            <button class="btn" onclick={handleSearch} disabled={!searchQuery.trim()}>
              {$t("courses.search_btn") ?? "Search"}
            </button>
          {/if}
        </div>
        <button class="btn" onclick={refreshItems} disabled={refreshing}>{$t("hotmart.refresh")}</button>
        <button class="btn" onclick={handleLogout}>{$t("hotmart.logout")}</button>
      </div>
    </div>

    {#if loadingItems}
      <div class="state">
        <span class="spinner"></span>
        <span class="spinner-text">{$t("hotmart.loading_courses")}</span>
      </div>
    {:else if itemsError}
      <div class="state">
        <p class="error-msg">{itemsError}</p>
        <button class="btn" onclick={loadItems}>{$t("common.retry")}</button>
      </div>
    {:else if items.length === 0}
      <p class="empty">{$t("hotmart.no_courses")}</p>
    {:else if filteredItems.length === 0}
      <div class="courses-header">
        <h1>{config.name}</h1>
        <span class="subtext">{items.length === 1 ? $t("hotmart.course_count_one", { count: items.length }) : $t("hotmart.course_count", { count: items.length })}</span>
      </div>
      <p class="empty">{$t("courses.no_search_results") ?? "No matching courses"}</p>
    {:else}
      <div class="courses-header">
        <h1>{config.name}</h1>
        <span class="subtext">{filteredItems.length === 1 ? $t("hotmart.course_count_one", { count: filteredItems.length }) : $t("hotmart.course_count", { count: filteredItems.length })}</span>
      </div>

      <div class="courses-list">
        {#each paginatedItems as item, idx (`${getItemId(item)}_${idx}`)}
          <CourseCard
            name={getItemName(item)}
            price={getItemSubtitle(item)}
            imageUrl={getItemImage(item)}
            externalPlatform={item.external_platform === true}
            externalUrl={typeof item.external_url === "string" ? item.external_url : undefined}
            downloadStatus={getDownloadStatus(item)}
            downloadPercent={getDownloadPercent(item)}
            onDownload={() => downloadItem(item)}
            onChooseSections={config.commands.curriculum && item.external_platform !== true ? () => chooseSections(item) : undefined}
          />
        {/each}
      </div>

      {#if config.commands.curriculum}
        <CourseSectionsDialog
          bind:courseId={sectionsCourseId}
          courseName={sectionsCourse ? getItemName(sectionsCourse) : ""}
          command={config.commands.curriculum}
          onConfirm={(ids) => sectionsCourse && downloadItem(sectionsCourse, ids)}
        />
      {/if}

      {#if totalPages > 1}
        <div class="pagination">
          <span class="pagination-info">
            {$t("hotmart.page_of", { current: currentPage, total: totalPages })}, {filteredItems.length === 1 ? $t("hotmart.course_count_one", { count: filteredItems.length }) : $t("hotmart.course_count", { count: filteredItems.length })}
          </span>
          <div class="pagination-controls">
            <button class="btn pagination-btn" disabled={currentPage <= 1} onclick={() => goToPage(currentPage - 1)} aria-label={$t("courses.previous_page")} data-dir="back"><LineIcon name="chevronRight" size={16} /></button>
            {#each pageNumbers() as pg}
              {#if pg === -1}
                <span class="pagination-ellipsis">&hellip;</span>
              {:else}
                <button class="btn pagination-btn" class:active={pg === currentPage} onclick={() => goToPage(pg)}>{pg}</button>
              {/if}
            {/each}
            <button class="btn pagination-btn" disabled={currentPage >= totalPages} onclick={() => goToPage(currentPage + 1)} aria-label={$t("courses.next_page")}><LineIcon name="chevronRight" size={16} /></button>
          </div>
        </div>
      {/if}
    {/if}
  </div>
{:else if config}
  <div class="login">
    <h1>{config.name}</h1>
    <div class="login-body">

      {#if sessionNotice === "expired"}
        <div class="notice notice-warning" role="status">{$t("courses.session_expired")}</div>
      {:else if sessionNotice === "unreachable"}
        <div class="notice notice-danger session-notice" role="status">
          <strong>{$t("courses.not_reachable")}</strong>
          <span>{$t("courses.not_reachable_hint")}</span>
          {#if sessionNoticeDetail}<code>{sessionNoticeDetail}</code>{/if}
          <button class="btn" onclick={checkSession}>{$t("common.retry")}</button>
        </div>
      {/if}

      {#if config.login_methods.length > 1}
        <div class="segmented" role="group">
          {#each config.login_methods as method, i}
            <button
              class="segmented-btn" type="button"
              class:active={loginTabIndex === i}
              onclick={() => { loginTabIndex = i; error = ""; }}
            >
              {#if method.method_type === "email_password"}Email & Password
              {:else if method.method_type === "email_only"}Email
              {:else if method.method_type === "token"}Token
              {:else if method.method_type === "cookies"}Cookies
              {:else if method.method_type === "browser"}{$t("courses.browser")}
              {:else}{method.method_type}{/if}
            </button>
          {/each}
        </div>
      {/if}

      {#if currentMethod?.method_type === "browser"}
        <div class="form">
          {#if error}
            <p class="error-msg">{error}</p>
          {/if}
          <p class="browser-hint">{$t("courses.browser_hint")}</p>
          <button type="button" class="btn btn-lg btn-primary" onclick={handleBrowserLogin} disabled={loading}>
            {#if loading}
              {$t("hotmart.authenticating")}
            {:else}
              {$t("courses.login_with_browser")}
            {/if}
          </button>
        </div>
      {:else if currentMethod}
        <form class="form" onsubmit={(e) => { e.preventDefault(); handleLogin(); }}>
          {#each currentMethod.extra_fields.filter(f => f.field_type !== "hidden") as field}
            <label class="field">
              <span class="field-label">{field.label}</span>
              <input
                type={field.field_type === "url" ? "url" : "text"}
                placeholder={field.placeholder}
                bind:value={extraFields[field.key]}
                class="input"
                disabled={loading}
                required
              />
            </label>
          {/each}

          {#if currentMethod.method_type === "email_password"}
            <label class="field">
              <span class="field-label">{$t("hotmart.email_label")}</span>
              <input type="email" placeholder={$t("hotmart.email_placeholder")} bind:value={email} class="input" disabled={loading} required />
            </label>
            <label class="field">
              <span class="field-label">{$t("hotmart.password_label")}</span>
              <input type="password" placeholder={$t("hotmart.password_placeholder")} bind:value={password} class="input" disabled={loading} required />
            </label>
          {:else if currentMethod.method_type === "email_only"}
            <label class="field">
              <span class="field-label">{$t("hotmart.email_label")}</span>
              <input type="email" placeholder={$t("hotmart.email_placeholder")} bind:value={email} class="input" disabled={loading || otpSent} required />
            </label>
            {#if otpSent}
              <p class="otp-hint">{$t("courses.otp_check_email")}</p>
              <label class="field">
                <span class="field-label">{$t("courses.otp_code_label")}</span>
                <input type="text" inputmode="numeric" maxlength="6" placeholder="000000" bind:value={otpCode} class="input otp-input" disabled={loading} required />
              </label>
            {/if}
          {:else if currentMethod.method_type === "token"}
            <label class="field">
              <span class="field-label">Token</span>
              <textarea placeholder="Paste token or cookie string..." bind:value={token} class="input token-input" disabled={loading} required></textarea>
            </label>
            <label class="file-upload-label">
              <input type="file" accept=".json,.txt" onchange={handleFileUpload} class="file-input" />
              <span class="btn">{$t("udemy.upload_file") ?? "Upload file"}</span>
            </label>
          {:else if currentMethod.method_type === "cookies"}
            {#if cookieAccounts.length > 0}
              <div class="saved-cookies">
                <span class="field-label">{$t("courses.saved_cookies_title")}</span>
                <p class="browser-hint">{$t("courses.saved_cookies_hint")}</p>
                <div class="saved-cookies-list">
                  {#each cookieAccounts as account (account.slug)}
                    <button type="button" class="btn" onclick={() => useSavedCookies(account)} disabled={loading || usingSavedCookies}>
                      {usingSavedCookies ? $t("hotmart.authenticating") : $t("courses.use_saved_cookies", { account: account.alias || account.slug })}
                    </button>
                  {/each}
                </div>
              </div>
            {/if}
            <label class="field">
              <span class="field-label">{$t("courses.cookies_paste_label")}</span>
              <textarea placeholder={$t("courses.cookies_paste_placeholder")} bind:value={cookiesText} class="input token-input" disabled={loading} required></textarea>
            </label>
            <label class="file-upload-label">
              <input type="file" accept=".json,.txt" onchange={handleFileUpload} class="file-input" />
              <span class="btn">{$t("udemy.upload_file") ?? "Upload file"}</span>
            </label>
          {/if}

          {#if error}
            <p class="error-msg">{error}</p>
          {/if}

          {#if captchaWarning}
            <p class="captcha-warning">{$t("hotmart.captcha_detected")}</p>
          {/if}

          <button type="submit" class="btn btn-lg btn-primary" disabled={loading || (otpSent && otpCode.length < 4)}>
            {#if loading}
              {$t("hotmart.authenticating")}
            {:else if otpSent}
              {$t("courses.verify_code")}
            {:else}
              {$t("hotmart.login")}
            {/if}
          </button>
        </form>
      {/if}
    </div>
  </div>
{/if}
</div>

<style>
  .platform {
    width: 100%;
    max-width: 1040px;
    padding: var(--space-4) clamp(var(--space-4), 5cqw, 56px) var(--space-8);
    container: platform / inline-size;
  }

  .back-link {
    display: inline-flex;
    align-items: center;
    min-height: 28px;
    font-size: var(--text-md);
    font-weight: 500;
    color: var(--accent-hi);
  }

  h1 {
    margin: 0;
    font-size: var(--text-poster-sm);
    line-height: 0.98;
    font-weight: 750;
    letter-spacing: -0.04em;
    overflow-wrap: anywhere;
  }

  .state {
    display: grid;
    justify-items: start;
    gap: var(--space-3);
    padding-block: var(--space-5);
  }

  .page-logged {
    display: grid;
    gap: var(--space-4);
    padding-block-start: var(--space-3);
  }

  .session-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-4);
    order: 1;
  }

  .courses-header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-2) var(--space-4);
  }

  .courses-list {
    order: 2;
    border-top: 3px solid var(--text);
  }

  .pagination,
  .empty {
    order: 3;
  }

  .session-info,
  .subtext,
  .spinner-text,
  .pagination-info,
  .empty {
    margin: 0;
    font-size: var(--text-md);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .session-actions,
  .search-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .search-bar .input {
    width: 220px;
  }

  .pagination {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .pagination-controls {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  .pagination-btn {
    min-width: 34px;
    padding-inline: var(--space-2);
    font-variant-numeric: tabular-nums;
  }

  .pagination-btn.active {
    background: var(--accent-soft);
    border-color: transparent;
    color: var(--accent-hi);
  }

  .pagination-btn[data-dir="back"] :global(svg) {
    transform: scaleX(-1);
  }

  .pagination-ellipsis {
    min-width: 28px;
    text-align: center;
    color: var(--text-muted);
  }

  .login {
    display: grid;
    gap: var(--space-5);
    padding-block-start: var(--space-3);
  }

  .login-body {
    display: grid;
    justify-items: start;
    gap: var(--space-4);
    max-width: 460px;
    padding-block-start: var(--space-5);
    border-top: 3px solid var(--text);
  }

  .form {
    display: grid;
    gap: var(--space-3);
    width: 100%;
  }

  .form .field {
    display: grid;
    gap: var(--space-1);
  }

  .field-label {
    font-size: var(--text-base);
    font-weight: 550;
  }

  .input {
    width: 100%;
  }

  .token-input {
    min-height: 96px;
    padding: var(--space-2) var(--space-3);
    resize: vertical;
    font-family: var(--font-mono);
    font-size: var(--text-base);
  }

  .otp-input {
    font-family: var(--font-mono);
    font-size: var(--text-xl);
    letter-spacing: 6px;
  }

  .otp-hint,
  .browser-hint,
  .error-msg,
  .captcha-warning {
    margin: 0;
    font-size: var(--text-base);
    line-height: 1.5;
    color: var(--text-muted);
  }

  .error-msg {
    color: var(--danger);
  }

  .captcha-warning {
    color: var(--warning);
  }

  .file-upload-label {
    display: flex;
    cursor: pointer;
  }

  .file-input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }

  .file-input:focus-visible + .btn {
    outline: var(--focus-ring);
    outline-offset: 2px;
  }

  .saved-cookies {
    display: grid;
    gap: var(--space-2);
    padding-block-end: var(--space-3);
    border-bottom: var(--hairline) solid var(--separator);
  }

  .saved-cookies-list {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .session-notice {
    display: grid;
    justify-items: start;
    gap: var(--space-2);
  }

  .session-notice code {
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    overflow-wrap: anywhere;
  }

  @container platform (max-width: 560px) {
    h1 {
      font-size: var(--text-display);
    }

    .session-actions,
    .search-bar,
    .search-bar .input {
      width: 100%;
    }
  }
</style>
