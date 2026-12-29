<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { onMount } from "svelte";
  import { t } from "$lib/i18n";
  import { setToolbar } from "$lib/stores/toolbar-store.svelte";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import { pluralKey } from "$lib/home/plural";
  import NavIcon from "$components/shell/NavIcon.svelte";

  type PluginNavInfo = {
    route: string;
    label: Record<string, string>;
    icon_svg: string | null;
    group: string;
    order: number;
  };

  type PluginLoadError = {
    message: string;
    kind: string;
    plugin_abi?: number | null;
    expected_abi?: number | null;
  };

  type PluginInfo = {
    id: string;
    name: string;
    version: string;
    description: string;
    author: string;
    enabled: boolean;
    loaded: boolean;
    icon: string | null;
    nav: PluginNavInfo[];
    load_error?: PluginLoadError | null;
  };

  type MarketplaceEntry = {
    id: string;
    name: string;
    description: string;
    author: string;
    repo: string;
    homepage: string | null;
    tags: string[];
    official: boolean;
    capabilities: string[];
    installed: boolean;
    installed_version: string | null;
  };

  const CAP_LABELS: Record<string, string> = {
    "core:events": "cap_events",
    "core:toast": "cap_toast",
    "core:settings": "cap_settings",
    "core:filesystem": "cap_filesystem",
    "core:proxy": "cap_proxy",
    "core:tools": "cap_tools",
    "core:download-queue": "cap_download_queue",
  };

  function capLabel(cap: string): string {
    const key = CAP_LABELS[cap];
    return key ? $t(`marketplace.${key}`) : cap;
  }

  function getPluginIcon(id: string): string {
    const norm = id.toLowerCase();
    if (norm === "convert" || norm.includes("convert")) return "convert";
    if (norm === "courses" || norm.includes("course")) return "courses";
    if (norm === "telegram" || norm.includes("telegram")) return "telegram";
    return id;
  }

  type UpdateInfo = {
    id: string;
    installed_version: string;
    latest_version: string;
    repo: string;
    has_update: boolean;
  };

  let activeTab = $state<"installed" | "browse">("installed");
  let plugins = $state<PluginInfo[]>([]);
  let loadingInstalled = $state(true);
  let updates = $state<Record<string, UpdateInfo>>({});
  let updatingId = $state<string | null>(null);

  let registry = $state<MarketplaceEntry[]>([]);
  let loadingBrowse = $state(false);
  let browseError = $state(false);
  let browseFetched = $state(false);

  async function refreshPlugins() {
    try {
      plugins = await invoke<PluginInfo[]>("list_plugins");
    } catch {
      plugins = [];
    }
  }

  onMount(async () => {
    await refreshPlugins();
    loadingInstalled = false;
    if (plugins.length === 0) {
      switchTab("browse");
    }

    if (plugins.length > 0) {
      invoke<UpdateInfo[]>("check_plugin_updates")
        .then((updateList) => {
          for (const u of updateList) {
            if (u.has_update) updates[u.id] = u;
          }
        })
        .catch(() => {});
    }
  });

  async function loadBrowse() {
    loadingBrowse = true;
    browseError = false;
    try {
      const timeout = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), 15000)
      );
      registry = await Promise.race([
        invoke<MarketplaceEntry[]>("fetch_marketplace_registry"),
        timeout,
      ]);
      browseFetched = true;
    } catch {
      browseError = true;
    }
    loadingBrowse = false;
  }

  function switchTab(tab: "installed" | "browse") {
    activeTab = tab;
    if (tab === "browse" && !browseFetched) {
      loadBrowse();
    }
  }

  async function uninstallPlugin(id: string) {
    try {
      await invoke("uninstall_plugin", { pluginId: id });
      plugins = plugins.filter((p) => p.id !== id);
      delete updates[id];
      const idx = registry.findIndex((p) => p.id === id);
      if (idx >= 0) {
        registry[idx] = { ...registry[idx], installed: false, installed_version: null };
      }
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e?.message ?? $t("common.error");
      showToast("error", msg);
    }
  }

  let installingId = $state<string | null>(null);

  async function updatePlugin(id: string) {
    const info = updates[id];
    if (!info) return;
    updatingId = id;
    try {
      await invoke("update_plugin", { pluginId: id, repo: info.repo });
      delete updates[id];
      const idx = plugins.findIndex((p) => p.id === id);
      if (idx >= 0) {
        plugins[idx] = { ...plugins[idx], version: info.latest_version };
      }
    } catch {}
    updatingId = null;
  }

  async function installPlugin(id: string, repo: string) {
    installingId = id;
    try {
      await invoke("install_plugin_from_registry", { pluginId: id, repo });
      await refreshPlugins();
      const idx = registry.findIndex((p) => p.id === id);
      if (idx >= 0) {
        const installed = plugins.find((p) => p.id === id);
        registry[idx] = {
          ...registry[idx],
          installed: true,
          installed_version: installed?.version ?? registry[idx].installed_version,
        };
      }
    } catch (e: any) {
      const raw = typeof e === "string" ? e : e?.message ?? $t("common.error");
      const msg = raw.startsWith("NetworkUnreachable|")
        ? $t("marketplace.install_network_error")
        : raw;
      showToast("error", msg);
    }
    installingId = null;
  }

  async function togglePlugin(id: string, enabled: boolean) {
    try {
      await invoke("set_plugin_enabled", { pluginId: id, enabled });
      const idx = plugins.findIndex((p) => p.id === id);
      if (idx >= 0) plugins[idx] = { ...plugins[idx], enabled };
    } catch (e: any) {
      const msg = typeof e === "string" ? e : e?.message ?? $t("common.error");
      showToast("error", msg);
    }
  }

  let sidebarPlugins = $derived(plugins.filter((p) => p.enabled));
  let hiddenPlugins = $derived(plugins.filter((p) => !p.enabled));

  $effect(() => {
    return setToolbar({
      segments: [
        { id: "installed", label: $t("marketplace.installed") as string, count: plugins.length },
        { id: "browse", label: $t("marketplace.browse") as string },
      ],
      activeSegment: activeTab,
      onSegment: (id) => switchTab(id as "installed" | "browse"),
    });
  });
</script>

<div class="marketplace">
  {#if activeTab === "installed"}
    {#if loadingInstalled}
      <span class="spinner" role="status" aria-label={$t("marketplace.browse_loading")}></span>
    {:else if plugins.length === 0}
      <div class="message">
        <h1>{$t("marketplace.no_plugins")}</h1>
        <button type="button" class="btn btn-lg btn-primary" onclick={() => switchTab("browse")}>
          {$t("marketplace.browse")}
        </button>
      </div>
    {:else}
      <h1>{$t(pluralKey("marketplace.installed_count", plugins.length), { count: plugins.length })}</h1>
      <p class="lead">{$t("marketplace.installed_hint")}</p>
      {#if sidebarPlugins.length > 0}
        <h2>{$t("marketplace.section_in_sidebar")}</h2>
        <ul>{#each sidebarPlugins as plugin (plugin.id)}{@render installedRow(plugin)}{/each}</ul>
      {/if}
      {#if hiddenPlugins.length > 0}
        <h2>{$t("marketplace.section_hidden")}</h2>
        <ul>{#each hiddenPlugins as plugin (plugin.id)}{@render installedRow(plugin)}{/each}</ul>
      {/if}
    {/if}
  {:else if loadingBrowse}
    <p class="lead" role="status">{$t("marketplace.browse_loading")}</p>
  {:else if browseError}
    <div class="message">
      <h1>{$t("marketplace.browse_error")}</h1>
      <p class="lead">{$t("marketplace.browse_error_hint")}</p>
      <button type="button" class="btn btn-lg" onclick={loadBrowse}>{$t("marketplace.browse_retry")}</button>
    </div>
  {:else if registry.length === 0}
    <h1>{$t("marketplace.browse_empty")}</h1>
  {:else}
    <h1>{$t("marketplace.browse_title")}</h1>
    <p class="lead">{$t("marketplace.browse_lead")}</p>
    <ul class="ruled">
      {#each registry as entry (entry.id)}
        <li>
          <span class="mark"><NavIcon icon={getPluginIcon(entry.id)} size={28} /></span>
          <div class="body">
            <h3>{entry.name}</h3>
            <p class="meta">
              {$t("marketplace.by_author", { author: entry.author })},
              {$t(entry.official ? "marketplace.official_badge" : "marketplace.community_badge").toLowerCase()}
            </p>
            <p>{entry.description}</p>
            {#if entry.tags.length > 0}<p class="meta">{entry.tags.join(", ")}</p>{/if}
            {#if entry.capabilities.length > 0}
              <details>
                <summary>{$t("marketplace.capabilities")} ({entry.capabilities.length})</summary>
                <ul class="capabilities">
                  {#each entry.capabilities as cap (cap)}<li>{capLabel(cap)}</li>{/each}
                </ul>
              </details>
            {/if}
          </div>
          <div class="actions">
            {#if entry.installed}
              <span class="meta">{$t("marketplace.installed_badge")}</span>
            {:else}
              <button type="button" class="btn btn-primary" disabled={installingId === entry.id} onclick={() => installPlugin(entry.id, entry.repo)}>
                {$t(installingId === entry.id ? "marketplace.installing" : "marketplace.install")}
              </button>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</div>

{#snippet installedRow(plugin: PluginInfo)}
  <li>
    <span class="mark"><NavIcon icon={getPluginIcon(plugin.id)} iconSvg={plugin.nav?.[0]?.icon_svg || undefined} size={28} /></span>
    <div class="body">
      <h3>{plugin.name}</h3>
      <p class="meta">
        {[$t("marketplace.version", { version: plugin.version }), plugin.author && $t("marketplace.by_author", { author: plugin.author })].filter(Boolean).join(" ")}
      </p>
      {#if plugin.description}<p>{plugin.description}</p>{/if}
      {#if plugin.enabled && !plugin.loaded && plugin.load_error}
        {@const incompatible = plugin.load_error.kind === "abi_mismatch" || plugin.load_error.kind === "missing_abi_symbol"}
        <div class="notice {incompatible ? 'notice-warning' : 'notice-danger'}">
          <div class="notice-body">
            <strong>{$t(incompatible ? "marketplace.plugin_incompatible_title" : "marketplace.plugin_load_failed_title")}</strong>
            {$t(incompatible ? "marketplace.plugin_incompatible_hint" : "marketplace.plugin_load_failed_hint")}
            <code>{plugin.load_error.message}</code>
          </div>
        </div>
      {/if}
    </div>
    <div class="actions">
      {#if updates[plugin.id]}
        <button type="button" class="btn btn-primary" disabled={updatingId === plugin.id} onclick={() => updatePlugin(plugin.id)} title={$t("marketplace.update_hint", { version: updates[plugin.id].latest_version })}>
          {$t(updatingId === plugin.id ? "marketplace.updating" : "marketplace.update_available")}
        </button>
      {/if}
      <button type="button" class="btn btn-ghost" onclick={() => uninstallPlugin(plugin.id)}>{$t("marketplace.uninstall")}</button>
      <button
        type="button"
        class="toggle"
        class:on={plugin.enabled}
        role="switch"
        aria-checked={plugin.enabled}
        aria-label="{$t('marketplace.show_in_sidebar')}: {plugin.name}"
        title={$t("marketplace.show_in_sidebar")}
        onclick={() => togglePlugin(plugin.id, !plugin.enabled)}
      >
        <span class="toggle-knob"></span>
      </button>
    </div>
  </li>
{/snippet}

<style>
  .marketplace {
    width: 100%;
    max-width: 1040px;
    padding: var(--space-5) clamp(var(--space-4), 5cqw, 56px) var(--space-8);
    container: marketplace / inline-size;
  }

  h1 {
    max-width: 16ch;
    margin: 0;
    font-size: var(--text-poster-sm);
    line-height: 0.98;
    font-weight: 750;
    letter-spacing: -0.04em;
    text-wrap: balance;
  }

  .lead {
    max-width: 60ch;
    margin: var(--space-3) 0 var(--space-5);
    font-size: var(--text-md);
    line-height: 1.5;
    color: var(--text-muted);
  }

  h2 {
    margin: 0;
    padding-block: var(--space-4) var(--space-2);
    border-bottom: 3px solid var(--text);
    font-size: var(--text-lg);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .ruled {
    border-top: 3px solid var(--text);
  }

  ul:not(.capabilities) > li {
    display: grid;
    grid-template-columns: 28px minmax(0, 1fr) auto;
    gap: var(--space-1) var(--space-4);
    padding-block: var(--space-4);
    border-top: var(--hairline) solid var(--separator);
  }

  ul:not(.capabilities) > li:first-child {
    border-top: none;
  }

  .mark {
    color: var(--accent-hi);
  }

  .body {
    display: grid;
    gap: var(--space-1);
  }

  h3 {
    margin: 0;
    font-size: var(--text-xl);
    line-height: var(--leading-xl);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  .body p {
    max-width: 62ch;
    margin: 0;
    font-size: var(--text-base);
    line-height: 1.5;
  }

  .body .meta,
  .meta {
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .actions {
    display: flex;
    align-items: center;
    align-self: start;
    gap: var(--space-3);
  }

  summary {
    display: inline-flex;
    align-items: center;
    min-height: 28px;
    font-size: var(--text-base);
    font-weight: 500;
    color: var(--accent-hi);
    cursor: pointer;
  }

  .capabilities li {
    padding-block: 2px;
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .notice code {
    display: block;
    margin-block-start: var(--space-1);
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    word-break: break-all;
  }

  .message {
    display: grid;
    justify-items: start;
    gap: var(--space-4);
  }

  .message .lead {
    margin: 0;
  }

  @container marketplace (max-width: 560px) {
    h1 {
      font-size: var(--text-display);
    }

    .actions {
      grid-column: 2 / -1;
      margin-block-start: var(--space-2);
    }
  }
</style>
