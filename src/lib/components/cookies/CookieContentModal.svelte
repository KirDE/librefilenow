<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { toBody } from "$lib/to-body";
  import { t } from "$lib/i18n";
  import { showToast } from "$lib/stores/toast-store.svelte";

  type Props = {
    open: boolean;
    domain: string;
    slug: string;
    content: string;
    path: string;
    onClose: () => void;
  };

  let { open, domain, slug, content, path, onClose }: Props = $props();

  let filter = $state("");
  let nowSec = $derived(Math.floor(Date.now() / 1000));

  type ParsedLine = {
    raw: string;
    domain: string;
    name: string;
    value: string;
    expires: number;
    http_only: boolean;
    expired: boolean;
  };

  let parsed = $derived.by<ParsedLine[]>(() => {
    const out: ParsedLine[] = [];
    for (const raw of content.split("\n")) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      let effective = trimmed;
      let http_only = false;
      if (trimmed.startsWith("#HttpOnly_")) {
        effective = trimmed.slice("#HttpOnly_".length);
        http_only = true;
      } else if (trimmed.startsWith("#")) {
        continue;
      }
      const parts = effective.split("\t");
      if (parts.length < 7) continue;
      const expires = parseInt(parts[4] ?? "0", 10) || 0;
      out.push({
        raw,
        domain: parts[0] ?? "",
        name: parts[5] ?? "",
        value: parts[6] ?? "",
        expires,
        http_only,
        expired: expires > 0 && expires < nowSec,
      });
    }
    return out;
  });

  let filtered = $derived(
    !filter.trim()
      ? parsed
      : parsed.filter((p) => p.name.toLowerCase().includes(filter.toLowerCase().trim())),
  );

  let expiredCount = $derived(parsed.filter((p) => p.expired).length);

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(content);
      showToast("success", $t("settings.cookies.modal_copied") as string);
    } catch {
      showToast("error", "clipboard");
    }
  }
</script>

{#if open}
  <div
    class="cookie-overlay"
    use:toBody
    onclick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    onkeydown={(e) => { if (e.key === "Escape") onClose(); }}
    role="presentation"
  >
    <div class="sheet cookie-sheet" role="dialog" aria-modal="true" aria-label={$t("settings.cookies.modal_title") as string}>
      <header class="sheet-head">
        <h2 class="sheet-title">{domain}{slug !== "_default" ? `/${slug}` : ""}</h2>
        <button type="button" class="btn btn-icon btn-sm" onclick={onClose} aria-label={$t("settings.cookies.modal_close") as string}><LineIcon name="close" size={16} /></button>
      </header>

      <div class="toolbar">
        <input
          type="search"
          class="input input-search"
          placeholder={$t("settings.cookies.modal_filter_placeholder") as string}
          bind:value={filter}
        />
        <button type="button" class="btn" onclick={copyAll}>
          {$t("settings.cookies.modal_copy_all")}
        </button>
      </div>

      <div class="list">
        {#if filtered.length === 0}
          <p class="empty">{$t("settings.cookies.modal_no_results")}</p>
        {:else}
          <ul>
            {#each filtered as row, i (row.name + i)}
              <li class:expired={row.expired}>
                <span class="row-name">{row.name}</span>
                <span class="row-domain">{row.domain}</span>
                <span class="row-value">{row.value}</span>
                {#if row.expired}
                  <span class="expired-tag">{$t("settings.cookies.modal_expired_tag")}</span>
                {/if}
                {#if row.http_only}
                  <span class="httponly-tag">httpOnly</span>
                {/if}
              </li>
            {/each}
          </ul>
        {/if}
      </div>

      <footer class="foot">
        <span class="stat">{$t("settings.cookies.modal_total", { count: String(parsed.length) })}</span>
        {#if expiredCount > 0}
          <span class="stat warn">{$t("settings.cookies.modal_expired_count", { count: String(expiredCount) })}</span>
        {/if}
        <span class="path" title={path}>{path}</span>
      </footer>
    </div>
  </div>
{/if}

<style>
  .cookie-sheet {
    display: flex;
    flex-direction: column;
    width: min(720px, 100%);
    max-height: min(80vh, 100%);
  }

  .toolbar {
    display: flex;
    gap: var(--space-2);
    padding: 0 var(--space-5) var(--space-3);
  }

  .toolbar .input {
    flex: 1;
    min-width: 0;
  }

  .list {
    flex: 1;
    overflow-y: auto;
    padding-inline: var(--space-5);
  }

  .list ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .list li {
    display: grid;
    grid-template-columns: 1.2fr 1.4fr 2fr auto auto;
    gap: var(--space-3);
    align-items: baseline;
    padding-block: var(--space-2);
    border-top: var(--hairline) solid var(--separator);
    font-family: var(--font-mono);
    font-size: var(--text-sm);
  }

  .list li > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .row-name {
    font-weight: 600;
  }

  .row-domain,
  .httponly-tag,
  .expired .row-value {
    color: var(--text-muted);
  }

  .expired-tag,
  .stat.warn {
    color: var(--danger);
  }

  .empty {
    margin: 0;
    padding-block: var(--space-5);
    color: var(--text-muted);
  }

  .foot {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    padding: var(--space-3) var(--space-5) var(--space-4);
    border-top: var(--hairline) solid var(--separator);
    font-size: var(--text-sm);
  }

  .path {
    margin-inline-start: auto;
    font-family: var(--font-mono);
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }
</style>
