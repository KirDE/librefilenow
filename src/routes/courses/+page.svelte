<script lang="ts">
  import PluginGuard from "$components/plugins/PluginGuard.svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { pluginInvoke } from "$lib/plugin-invoke";
  import { onMount } from "svelte";
  import { PLATFORM_ICONS, DEFAULT_ICON } from "./platform-icons";
  import { t } from "$lib/i18n";

  type PlatformConfig = {
    id: string;
    name: string;
    color: string;
    icon: string;
    commands: { check_session: string };
  };

  const FALLBACK_PLATFORMS: PlatformConfig[] = [
    { id: "hotmart", name: "Hotmart", color: "#F04E23", icon: "hotmart", commands: { check_session: "hotmart_check_session" } },
    { id: "udemy", name: "Udemy", color: "#A435F0", icon: "udemy", commands: { check_session: "udemy_check_session" } },
    { id: "kiwify", name: "Kiwify", color: "#22C55E", icon: "kiwify", commands: { check_session: "kiwify_check_session" } },
    { id: "rocketseat", name: "Rocketseat", color: "#8257E5", icon: "rocketseat", commands: { check_session: "rocketseat_check_session" } },
    { id: "metaanalysis", name: "Meta-Analysis Academy", color: "#4338CA", icon: "metaanalysis", commands: { check_session: "metaanalysis_check_session" } },
  ];

  type SessionState = "checking" | "connected" | "not-connected" | "expired" | "unreachable" | "missing";

  function errorMessage(e: unknown): string {
    if (typeof e === "string") return e;
    if (e instanceof Error) return e.message;
    if (e && typeof e === "object" && "message" in e && typeof e.message === "string") return e.message;
    return String(e);
  }

  export function classifySessionError(msg: string): SessionState {
    const lower = msg.toLowerCase();
    if (
      lower.startsWith("err_plugin_outdated") ||
      lower.includes("unknown command") ||
      (lower.includes("command") && lower.includes("not found")) ||
      lower.includes("no handler")
    ) return "missing";
    if (lower.includes("session_expired")) return "expired";
    if (lower.includes("not_authenticated") || lower.includes("not authenticated")) return "not-connected";
    return "unreachable";
  }

  type PluginStatus =
    | "checking"
    | "ready"
    | "not-installed"
    | "needs-restart"
    | "incompatible"
    | "load-failed";
  type PluginLoadError = {
    message: string;
    kind: string;
    plugin_abi?: number | null;
    expected_abi?: number | null;
  };
  let pluginStatus = $state<PluginStatus>("checking");
  let loadError = $state<PluginLoadError | null>(null);

  let platforms: PlatformConfig[] = $state([]);
  let searchQuery = $state("");
  let authStatus: Record<string, { state: SessionState; email: string | null; detail: string }> = $state({});
  let usingFallback = $state(false);

  let visiblePlatforms = $derived(platforms.filter((p) => authStatus[p.id]?.state !== "missing"));
  let hiddenCount = $derived(platforms.length - visiblePlatforms.length);

  let filteredPlatforms = $derived(
    searchQuery.trim() === ""
      ? visiblePlatforms
      : visiblePlatforms.filter((p) =>
          p.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
        )
  );

  onMount(async () => {
    console.log("[courses] onMount start");
    try {
      const plugins = await invoke<{
        id: string;
        enabled: boolean;
        loaded: boolean;
        load_error?: PluginLoadError | null;
      }[]>("list_plugins");
      console.log("[courses] list_plugins:", JSON.stringify(plugins));
      const courses = plugins.find((p) => p.id === "courses");
      if (!courses || !courses.enabled) {
        console.log("[courses] plugin not installed or disabled");
        pluginStatus = "not-installed";
        return;
      }
      if (!courses.loaded) {
        if (courses.load_error) {
          loadError = courses.load_error;
          pluginStatus =
            courses.load_error.kind === "abi_mismatch" ||
            courses.load_error.kind === "missing_abi_symbol"
              ? "incompatible"
              : "load-failed";
          console.log("[courses] plugin load failed:", courses.load_error);
        } else {
          console.log("[courses] plugin enabled but not loaded — needs restart");
          pluginStatus = "needs-restart";
        }
        return;
      }
      console.log("[courses] plugin ready");
      pluginStatus = "ready";
    } catch (e) {
      console.error("[courses] list_plugins failed:", e);
      pluginStatus = "ready";
    }

    try {
      console.log("[courses] calling get_platforms...");
      platforms = await pluginInvoke<PlatformConfig[]>("courses", "get_platforms");
      console.log("[courses] get_platforms returned:", platforms.length, "platforms", JSON.stringify(platforms.map(p => p.id)));
    } catch (e) {
      console.error("[courses] get_platforms FAILED, using fallback:", e);
      platforms = FALLBACK_PLATFORMS;
      usingFallback = true;
    }

    for (const platform of platforms) {
      authStatus[platform.id] = { state: "checking", email: null, detail: "" };
      if (!platform.commands?.check_session) {
        authStatus[platform.id] = { state: "missing", email: null, detail: "" };
        continue;
      }
      pluginInvoke<string>("courses", platform.commands.check_session)
        .then((email) => {
          authStatus[platform.id] = { state: "connected", email, detail: "" };
        })
        .catch((e) => {
          const detail = errorMessage(e);
          const state = classifySessionError(detail);
          console.log(`[courses] ${platform.id} session: ${state}`, detail);
          authStatus[platform.id] = { state, email: null, detail };
        });
    }
  });

  const STATE_LABEL: Partial<Record<SessionState, string>> = {
    expired: "courses.session_expired",
    unreachable: "courses.connection_failed",
    "not-connected": "courses.not_connected",
  };

  function getIconSvg(icon: string): string {
    return PLATFORM_ICONS[icon] ?? DEFAULT_ICON;
  }
</script>

{#if pluginStatus !== "ready"}
  <PluginGuard status={pluginStatus} detail={loadError?.message} />
{:else}
<div class="courses">
  <header>
    <h1>{$t("courses.title")}</h1>
    <p>{$t("courses.subtitle")}</p>
  </header>

  {#if usingFallback || hiddenCount > 0}
    <div class="notice notice-info">
      <div class="notice-body">{$t(usingFallback ? "courses.update_plugin_hint" : "courses.platform_hidden_hint")}</div>
    </div>
  {/if}

  {#if platforms.length > 8}
    <input class="input input-lg input-search" type="search" placeholder={$t("courses.search_placeholder")} aria-label={$t("courses.search_placeholder")} bind:value={searchQuery} />
  {/if}

  <ul>
    {#each filteredPlatforms as platform (platform.id)}
      {@const session = authStatus[platform.id]}
      <li>
        <a href="/courses/{platform.id}">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            {@html getIconSvg(platform.icon)}
          </svg>
          <strong>{platform.name}</strong>
          <span data-state={session?.state} title={session?.state === "unreachable" ? session.detail : undefined}>
            {session?.state === "connected" ? session.email : STATE_LABEL[session?.state ?? "checking"] ? $t(STATE_LABEL[session.state] ?? "") : ""}
          </span>
        </a>
      </li>
    {/each}
  </ul>
</div>
{/if}

<style>
  .courses {
    display: grid;
    gap: var(--space-5);
    width: 100%;
    max-width: 1040px;
    padding: var(--space-5) clamp(var(--space-4), 5cqw, 56px) var(--space-8);
    container: courses / inline-size;
  }

  h1 {
    margin: 0;
    font-size: var(--text-poster-md);
    line-height: var(--leading-poster);
    font-weight: 750;
    letter-spacing: -0.045em;
  }

  p {
    max-width: 60ch;
    margin: var(--space-3) 0 0;
    font-size: var(--text-md);
    line-height: 1.5;
    color: var(--text-muted);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    border-top: 3px solid var(--text);
  }

  a {
    display: grid;
    grid-template-columns: 26px minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-4);
    min-height: 72px;
    border-bottom: var(--hairline) solid var(--separator);
    color: var(--text);
    text-decoration: none;
  }

  svg {
    color: var(--accent-hi);
  }

  strong {
    font-family: var(--font-display);
    font-size: var(--text-2xl);
    line-height: var(--leading-2xl);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  a:hover strong {
    color: var(--accent-hi);
  }

  a:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 2px;
  }

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 260px;
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  span[data-state="connected"] {
    color: var(--success);
  }

  span[data-state="expired"] {
    color: var(--warning);
  }

  span[data-state="unreachable"] {
    color: var(--danger);
  }

  @container courses (max-width: 560px) {
    h1 {
      font-size: var(--text-poster-sm);
    }

    a {
      grid-template-columns: 26px minmax(0, 1fr);
      gap: 0 var(--space-4);
      padding-block: var(--space-3);
    }

    a span {
      grid-column: 2;
    }
  }
</style>
