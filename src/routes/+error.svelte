<script lang="ts">
  import { page } from "$app/state";
  import { t } from "$lib/i18n";
</script>

<div>
  <h1>{$t(page.status === 404 ? "common.page_not_found" : "common.error")}</h1>
  <p>{page.status === 404 ? page.url.pathname : page.error?.message}</p>
  <a href="/" class="btn btn-lg btn-primary">{$t("common.go_home")}</a>
</div>

<style>
  div {
    display: grid;
    justify-items: start;
    gap: var(--space-4);
    padding: var(--space-6) clamp(var(--space-4), 5cqw, 56px);
  }

  h1 {
    max-width: 14ch;
    margin: 0;
    font-size: var(--text-poster-sm);
    line-height: 0.98;
    font-weight: 750;
    letter-spacing: -0.04em;
  }

  p {
    margin: 0;
    font-family: var(--font-mono);
    font-size: var(--text-base);
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }

  a {
    text-decoration: none;
  }
</style>
