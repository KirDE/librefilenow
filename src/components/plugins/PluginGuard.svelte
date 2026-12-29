<script lang="ts">
  import { t } from "$lib/i18n";

  /** Full-page state for a plugin section that cannot be shown yet. */
  type Status = "checking" | "not-installed" | "needs-restart" | "incompatible" | "load-failed";
  let { status, detail = "" }: { status: Status; detail?: string } = $props();

  const COPY = {
    "not-installed": ["marketplace.plugin_not_installed", "marketplace.plugin_install_hint"],
    "needs-restart": ["marketplace.restart_required", "marketplace.plugin_restart_hint"],
    incompatible: ["marketplace.plugin_incompatible_title", "marketplace.plugin_incompatible_hint"],
    "load-failed": ["marketplace.plugin_load_failed_title", "marketplace.plugin_load_failed_hint"],
  } as const;
</script>

<div class="guard">
  {#if status === "checking"}
    <span class="spinner" role="status" aria-label={$t("marketplace.browse_loading")}></span>
  {:else}
    <h1>{$t(COPY[status][0])}</h1>
    <p>{$t(COPY[status][1])}</p>
    {#if detail}<code>{detail}</code>{/if}
    {#if status !== "needs-restart"}
      <a href="/marketplace" class="btn btn-lg btn-primary">{$t("marketplace.go_to_marketplace")}</a>
    {/if}
  {/if}
</div>

<style>
  .guard {
    display: grid;
    justify-items: start;
    gap: var(--space-4);
    padding: var(--space-5) clamp(var(--space-4), 5vw, 56px);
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

  p {
    max-width: 56ch;
    margin: 0;
    font-size: var(--text-md);
    line-height: 1.5;
    color: var(--text-muted);
  }

  code {
    max-width: 72ch;
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    color: var(--text-muted);
    overflow-wrap: anywhere;
    user-select: text;
  }

  a {
    text-decoration: none;
  }

  @media (max-width: 560px) {
    h1 {
      font-size: var(--text-display);
    }
  }
</style>
