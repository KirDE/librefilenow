<script lang="ts">
  import { tick } from "svelte";
  import { menuItems, onMenuKey } from "$lib/a11y/keys";
  import { t } from "$lib/i18n";
  import LineIcon from "$components/icons/LineIcon.svelte";
  import type { LineIconName } from "$lib/icons/line-icons";
  import type { MoreAction } from "$lib/home/librebox-controller";

  let { onPick }: { onPick: (action: MoreAction) => void } = $props();

  const items: { action: MoreAction; key: string; icon: LineIconName }[] = [
    { action: "batch", key: "home.action_batch", icon: "text" },
    { action: "torrent", key: "home.action_torrent", icon: "document" },
    { action: "advanced", key: "home.action_advanced", icon: "code" },
    { action: "p2p", key: "home.action_p2p", icon: "telegram" },
  ];

  let open = $state(false);
  let trigger = $state<HTMLButtonElement | null>(null);
  let menu = $state<HTMLDivElement | null>(null);
  const menuId = "home-more-menu";

  async function show(focusIndex = 0) {
    open = true;
    await tick();
    menuItems(menu)[focusIndex]?.focus();
  }

  function hide(returnFocus = true) {
    open = false;
    if (returnFocus) trigger?.focus();
  }

  function onTriggerKey(e: KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      void show(e.key === "ArrowUp" ? items.length - 1 : 0);
    }
  }

  function pick(action: MoreAction) {
    hide(false);
    onPick(action);
  }

  $effect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!menu?.contains(target) && !trigger?.contains(target)) hide(false);
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  });
</script>

<div class="more">
  <button
    bind:this={trigger}
    type="button"
    class="more-trigger"
    class:open
    aria-haspopup="menu"
    aria-expanded={open}
    aria-controls={open ? menuId : undefined}
    data-home-more
    onclick={() => (open ? hide() : show())}
    onkeydown={onTriggerKey}
  >
    {$t("home.more")}
    <LineIcon name="chevronDown" size={16} />
  </button>

  {#if open}
    <div
      bind:this={menu}
      id={menuId}
      class="popover more-menu"
      role="menu"
      aria-label={$t("home.more")}
      tabindex="-1"
      onkeydown={(e) => onMenuKey(e, menu, hide)}
    >
      {#each items as item (item.action)}
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          tabindex="-1"
          onclick={() => pick(item.action)}
        >
          <LineIcon name={item.icon} />
          <span>{$t(item.key)}</span>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .more {
    position: relative;
    flex-shrink: 0;
  }

  .more-trigger {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: 36px;
    margin-inline-end: calc(-1 * var(--space-2));
    padding: 0 var(--space-2);
    border: none;
    border-radius: 0;
    background: var(--bg);
    color: var(--text-muted);
    font-size: var(--text-md);
    font-weight: 500;
    cursor: pointer;
  }

  .more-trigger:hover,
  .more-trigger.open {
    color: var(--text);
  }

  .more-trigger:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 3px;
  }

  .more-menu {
    position: absolute;
    inset-block-end: calc(100% + var(--space-2));
    inset-inline-end: 0;
    min-width: 240px;
  }

  :global(.home[data-open="true"]) .more-menu {
    inset-block: calc(100% + var(--space-2)) auto;
  }
</style>
