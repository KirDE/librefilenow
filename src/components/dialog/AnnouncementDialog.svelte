<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { t } from "$lib/i18n";
  import DialogContainer from "./DialogContainer.svelte";
  import {
    getAnnouncementOpen,
    getActiveAnnouncement,
    dismissAnnouncement,
  } from "$lib/stores/announcement-store.svelte";
  import { open as openExternal } from "@tauri-apps/plugin-shell";

  let isOpen = $derived(getAnnouncementOpen());
  let item = $derived(getActiveAnnouncement());

  async function handleCTA() {
    if (item?.cta?.url) {
      try {
        await openExternal(item.cta.url);
      } catch {
        window.open(item.cta.url, "_blank");
      }
    }
    dismissAnnouncement(true);
  }

  function handleDismiss() {
    dismissAnnouncement(true);
  }
</script>

{#if item}
  <DialogContainer {isOpen} onClose={handleDismiss} titleId="announcement-modal-title">
    <header class="sheet-head">
      <h2 id="announcement-modal-title" class="sheet-title">{item.title}</h2>
      <button type="button" class="btn btn-icon" onclick={handleDismiss} aria-label={$t("common.close")}>
        <LineIcon name="close" size={16} />
      </button>
    </header>
    <div class="sheet-body">
      {#if item.thumbnail}
        <img src={item.thumbnail} alt="" loading="lazy" />
      {:else if item.badge}
        <p class="kind">{item.badge}</p>
      {/if}
      <p>{item.body}</p>
      {#if item.highlights && item.highlights.length > 0}
        <ul class="sheet-list">
          {#each item.highlights as highlight}
            <li>{highlight}</li>
          {/each}
        </ul>
      {/if}
    </div>
    <footer class="sheet-foot">
      <button type="button" class="btn btn-lg" onclick={handleDismiss}>{$t("common.close")}</button>
      {#if item.cta}
        <button type="button" class="btn btn-lg btn-primary" onclick={handleCTA}>{item.cta.label}</button>
      {/if}
    </footer>
  </DialogContainer>
{/if}

<style>
  img {
    display: block;
    width: 100%;
    aspect-ratio: 5 / 2;
    border-radius: var(--radius-sm);
    object-fit: cover;
  }

  .kind {
    font-weight: 600;
    color: var(--accent-hi);
  }

  li {
    padding-block: var(--space-2);
    font-size: var(--text-base);
  }
</style>
