<script lang="ts">
  import { page } from "$app/state";
  import { t } from "$lib/i18n";
  import NavIcon from "$components/shell/NavIcon.svelte";
  import { getUpdateInfo } from "$lib/stores/update-store.svelte";
  import { isActiveRoute, splitPhoneNav, type NavItem } from "$lib/nav-config";
  import LineIcon from "$components/icons/LineIcon.svelte";
  import DialogContainer from "$components/dialog/DialogContainer.svelte";
  import { isMac } from "$lib/platform";

  interface Props {
    primaryNav?: NavItem[];
    appNav?: NavItem[];
    pluginNav?: NavItem[];
    badgeLabel?: string;
    badgeCount?: number;
    collapsed?: boolean;
    onToggleCollapsed?: () => void;
  }

  let {
    primaryNav = [],
    appNav = [],
    pluginNav = [],
    badgeLabel = "",
    badgeCount = 0,
    collapsed = false,
    onToggleCollapsed,
  }: Props = $props();

  let updateInfo = $derived(getUpdateInfo());
  const shortcutLabel = isMac() ? "⌃⌘S" : "Ctrl+Shift+S";

  const PLUGINS_KEY = "libreget.sidebar.plugins_expanded";
  let pluginsExpanded = $state(
    typeof localStorage === "undefined"
      ? true
      : localStorage.getItem(PLUGINS_KEY) !== "0",
  );

  function togglePlugins() {
    pluginsExpanded = !pluginsExpanded;
    try {
      localStorage.setItem(PLUGINS_KEY, pluginsExpanded ? "1" : "0");
    } catch {}
  }

  function isActive(href: string): boolean {
    return isActiveRoute(href, page.url.pathname);
  }

  // Phone width: four tabs and a sheet with the rest.
  let phone = $derived(splitPhoneNav([...primaryNav, ...appNav, ...pluginNav]));
  let moreOpen = $state(false);
  let inMore = $derived(phone.more.some((item) => isActive(item.href)));

  function itemTitle(item: NavItem): string {
    return item.label || (item.labelKey ? $t(item.labelKey) : "");
  }

  let tip = $state<{ text: string; top: number; left: number } | null>(null);
  let tipTimer: ReturnType<typeof setTimeout> | undefined;
  let warmTimer: ReturnType<typeof setTimeout> | undefined;
  let warm = false;

  function showTip(event: MouseEvent | FocusEvent, text: string) {
    if (!collapsed) return;
    const el = event.currentTarget as HTMLElement;
    const place = () => {
      const r = el.getBoundingClientRect();
      tip = { text, top: r.top + r.height / 2, left: r.right + 8 };
      warm = true;
    };
    clearTimeout(tipTimer);
    clearTimeout(warmTimer);
    if (warm || event.type === "focus") place();
    else tipTimer = setTimeout(place, 300);
  }

  function hideTip() {
    clearTimeout(tipTimer);
    tip = null;
    warmTimer = setTimeout(() => (warm = false), 250);
  }

  $effect(() => {
    if (!collapsed) tip = null;
  });
</script>

{#snippet navLink(item: NavItem)}
  {@const title = itemTitle(item)}
  {@const active = isActive(item.href)}
  <a
    href={item.href}
    class="mac-nav-item"
    class:active
    title={collapsed ? undefined : title}
    aria-label={item.badge === "downloads" && badgeCount > 0 ? `${title} (${badgeLabel})` : title}
    aria-current={active ? "page" : undefined}
    onmouseenter={(e) => showTip(e, title)}
    onmouseleave={hideTip}
    onfocus={(e) => showTip(e, title)}
    onblur={hideTip}
  >
    <NavIcon icon={item.icon} iconSvg={item.iconSvg} />
    <span class="mac-nav-label">{title}</span>
    {#if item.badge === "downloads" && badgeCount > 0}
      <span class="mac-nav-badge live">{badgeLabel}</span>
    {:else if item.href === "/settings" && updateInfo.available}
      <span class="mac-nav-badge live update-badge">{$t("nav.update_badge")}</span>
    {/if}
  </a>
{/snippet}

<aside class="mac-source-list" class:collapsed aria-label={$t("nav.section_primary")}>
  <div class="mac-source-list-brand" data-tauri-drag-region><span data-tauri-drag-region>LibreGet</span></div>

  <nav class="mac-nav-section" aria-label={$t("nav.section_primary")}>
    {#each primaryNav as item (item.href)}
      {@render navLink(item)}
    {/each}
  </nav>

  <nav class="mac-nav-section" aria-label={$t("nav.section_app")}>
    <div class="mac-nav-section-header">{$t("nav.section_app")}</div>
    {#each appNav as item (item.href)}
      {@render navLink(item)}
    {/each}
  </nav>

  {#if pluginNav.length > 0}
    <nav class="mac-nav-section" aria-label={$t("nav.section_plugins")}>
      <div class="mac-nav-section-header">
        <span>{$t("nav.section_plugins")}</span>
        {#if !collapsed}
          <button
            type="button"
            class="mac-plugins-toggle"
            onclick={togglePlugins}
            aria-expanded={pluginsExpanded}
            aria-label={pluginsExpanded ? $t("nav.collapse_plugins") : $t("nav.expand_plugins")}
          >
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              {#if pluginsExpanded}
                <path d="M4 6l4 4 4-4" />
              {:else}
                <path d="M6 4l4 4-4 4" />
              {/if}
            </svg>
          </button>
        {/if}
      </div>
      {#if collapsed || pluginsExpanded}
        {#each pluginNav as item (item.href)}
          {@render navLink(item)}
        {/each}
      {/if}
    </nav>
  {/if}

  <div class="mac-source-list-footer">
    <button
      type="button"
      class="mac-sidebar-collapse"
      onclick={onToggleCollapsed}
      aria-label={`${$t(collapsed ? "nav.expand_sidebar" : "nav.collapse_sidebar")} ${shortcutLabel}`}
      aria-keyshortcuts={isMac() ? "Control+Meta+S" : "Control+Shift+S"}
      aria-expanded={!collapsed}
      title={$t(collapsed ? "nav.expand_sidebar" : "nav.collapse_sidebar")}
      data-ui-tooltip={$t(collapsed ? "nav.expand_sidebar" : "nav.collapse_sidebar")}
      onmouseenter={(e) => showTip(e, `${collapsed ? $t("nav.expand_sidebar") : $t("nav.collapse_sidebar")} ${shortcutLabel}`)}
      onmouseleave={hideTip}
      onfocus={(e) => showTip(e, `${collapsed ? $t("nav.expand_sidebar") : $t("nav.collapse_sidebar")} ${shortcutLabel}`)}
      onblur={hideTip}
    >
      <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="2.5" y="3.5" width="15" height="13" rx="1.5" />
        <path d="M7.5 3.5v13" />
        {#if collapsed}
          <path d="M11 8l2 2-2 2" />
        {:else}
          <path d="M13 8l-2 2 2 2" />
        {/if}
      </svg>
      <span class="mac-sidebar-collapse-label">{$t("nav.collapse_sidebar")}</span>
    </button>
  </div>
</aside>

<nav class="tab-bar" aria-label={$t("nav.section_primary")}>
  {#each phone.tabs as item (item.href)}
    {@render navLink(item)}
  {/each}
  <button type="button" class="mac-nav-item" class:active={inMore} aria-haspopup="dialog" aria-expanded={moreOpen} onclick={() => (moreOpen = true)}>
    <LineIcon name="more" size={20} strokeWidth={3} />
    <span class="mac-nav-label">{$t("nav.more")}</span>
  </button>
</nav>

<DialogContainer bind:isOpen={moreOpen} titleId="more-pages-title">
  {#snippet children(close)}
    <header class="sheet-head">
      <h2 class="sheet-title" id="more-pages-title">{$t("nav.more")}</h2>
      <button type="button" class="btn btn-icon" onclick={close} aria-label={$t("common.close")}>
        <LineIcon name="close" size={16} />
      </button>
    </header>
    <div class="sheet-body">
      <nav class="sheet-list" aria-label={$t("nav.more")}>
        {#each phone.more as item (item.href)}
          <a href={item.href} class="more-link" aria-current={isActive(item.href) ? "page" : undefined} onclick={close}>
            <NavIcon icon={item.icon} iconSvg={item.iconSvg} />
            {itemTitle(item)}
          </a>
        {/each}
      </nav>
    </div>
  {/snippet}
</DialogContainer>

{#if tip}
  <div class="mac-rail-tip" role="tooltip" style:top="{tip.top}px" style:left="{tip.left}px">{tip.text}</div>
{/if}

<style>
  .mac-sidebar-collapse {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: 36px;
    width: calc(100% - 2 * var(--space-2));
    margin-inline: var(--space-2);
    padding: 0 var(--space-2);
    border: none;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--text-dim);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
    flex-shrink: 0;
    overflow: hidden;
    transition: background var(--duration-fast, 120ms) var(--ease-out, ease-out), color var(--duration-fast, 120ms) var(--ease-out, ease-out);
  }

  .mac-sidebar-collapse:hover {
    background: var(--fill-1);
    color: var(--text);
  }

  .mac-sidebar-collapse:focus-visible {
    outline: var(--focus-ring);
    outline-offset: -2px;
  }

  .mac-sidebar-collapse-label {
    flex: 1;
    min-width: 0;
    text-align: start;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  :global([data-sidebar="collapsed"]) .mac-sidebar-collapse,
  .collapsed .mac-sidebar-collapse {
    justify-content: center;
    padding: 0;
  }

  :global([data-sidebar="collapsed"]) .mac-sidebar-collapse-label,
  .collapsed .mac-sidebar-collapse-label {
    display: none;
  }

  @media (max-width: 860px) {
    .mac-sidebar-collapse {
      justify-content: center;
      padding: 0;
    }

    .mac-sidebar-collapse-label {
      display: none;
    }
  }

  .more-link {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 48px;
    color: var(--text);
    font-size: var(--text-md);
    font-weight: 500;
    text-decoration: none;
  }

  .more-link[aria-current="page"] {
    color: var(--accent-hi);
    font-weight: 650;
  }

  .more-link:focus-visible {
    outline: var(--focus-ring);
    outline-offset: -2px;
  }

  .mac-rail-tip {
    position: fixed;
    transform: translateY(-50%);
    padding: 4px 9px;
    border-radius: var(--radius-md);
    background: var(--text);
    color: var(--bg);
    font-size: var(--text-sm);
    font-weight: 500;
    white-space: nowrap;
    pointer-events: none;
    z-index: 1000;
    animation: tip-in 140ms var(--ease-out);
  }

  @keyframes tip-in {
    from { opacity: 0; transform: translateY(-50%) translateX(-4px); }
    to { opacity: 1; transform: translateY(-50%) translateX(0); }
  }
</style>
