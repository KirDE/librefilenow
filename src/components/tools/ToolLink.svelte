<script lang="ts">
  /** One line of the tools index: name, what limits it, and a pin. */
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { t } from "$lib/i18n";
  import { toolHref, type IndexedTool, type OsName } from "$lib/tools/catalog";
  import { isPinned, pinTool, rememberTool } from "$lib/tools/shelf-store.svelte";

  let {
    entry,
    detailed = false,
    showSite = false,
    onhint,
  }: { entry: IndexedTool; detailed?: boolean; /** Outside its category many names are ambiguous. */ showSite?: boolean; onhint?: (text: string | null) => void } = $props();

  const ONLY: Record<OsName, string> = {
    windows: "tools.hub.only_windows",
    macos: "tools.hub.only_macos",
    linux: "tools.hub.only_linux",
  };

  let tool = $derived(entry.tool);
  let pinned = $derived(isPinned(tool.id));
  let site = $derived($t(`tools.categories.${tool.category}.name`) as string);
  let limits = $derived.by(() => {
    const out: string[] = [];
    if (tool.status === "soon") out.push($t("tools.hub.soon") as string);
    if (tool.status === "beta") out.push($t("tools.hub.beta") as string);
    if (tool.platforms.length === 1) out.push($t(ONLY[tool.platforms[0]]) as string);
    return out.join(", ");
  });
</script>

<li class:detailed class:soon={tool.status === "soon"}>
  <a
    href={toolHref(tool)}
    data-tool-link={tool.id}
    aria-describedby={detailed ? `desc-${tool.id}` : undefined}
    onclick={() => rememberTool(tool.id)}
    onpointerenter={() => onhint?.(entry.desc)}
    onpointerleave={() => onhint?.(null)}
    onfocus={() => onhint?.(entry.desc)}
    onblur={() => onhint?.(null)}
  >
    <span class="name">{entry.name}</span>
    {#if showSite}<span class="site">{site}</span>{/if}
    {#if limits}<small>{limits}</small>{/if}
    {#if detailed}<span class="desc" id="desc-{tool.id}">{entry.desc}</span>{/if}
  </a>
  <button
    type="button"
    class="pin"
    aria-pressed={pinned}
    onclick={() => pinTool(tool.id)}
    aria-label="{$t(pinned ? 'tools.hub.unpin' : 'tools.hub.pin')}: {entry.name}{showSite ? `, ${site}` : ''}"
    title={$t(pinned ? "tools.hub.unpin" : "tools.hub.pin")}
  >
    <LineIcon name="pin" size={16} />
  </button>
</li>

<style>
  li {
    position: relative;
    display: flex;
    align-items: center;
    break-inside: avoid;
  }

  a {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--space-2);
    min-height: 32px;
    padding-block: 5px;
    color: var(--text);
    font-size: var(--text-md);
    line-height: 22px;
    text-decoration: none;
  }

  a:hover .name,
  a:focus-visible .name {
    color: var(--accent-hi);
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
  }

  a:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 2px;
    border-radius: var(--radius-sm);
  }

  .site {
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  small {
    font-size: var(--text-sm);
    color: var(--text-dim);
  }

  .soon .name {
    color: var(--text-dim);
  }

  .pin {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    padding: 0;
    border: none;
    border-radius: var(--radius-sm);
    background: none;
    color: var(--text-dim);
    cursor: pointer;
    opacity: 0;
  }

  li:hover .pin,
  li:focus-within .pin,
  .pin[aria-pressed="true"] {
    opacity: 1;
  }

  .pin:hover {
    background: var(--fill-2);
    color: var(--text);
  }

  .pin:focus-visible {
    outline: var(--focus-ring);
    outline-offset: -2px;
  }

  .pin[aria-pressed="true"] {
    color: var(--cta-text, var(--cta));
  }

  .pin[aria-pressed="true"] :global(path) {
    fill: currentColor;
  }

  .detailed {
    align-items: flex-start;
    padding-block: var(--space-2);
    border-top: var(--hairline) solid var(--separator);
  }

  .detailed .name {
    font-family: var(--font-display);
    font-size: var(--text-lg);
    line-height: var(--leading-lg);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  .desc {
    flex-basis: 100%;
    font-size: var(--text-base);
    line-height: 1.45;
    color: var(--text-muted);
  }

  @media (hover: none) {
    .pin {
      opacity: 1;
    }
  }
</style>
