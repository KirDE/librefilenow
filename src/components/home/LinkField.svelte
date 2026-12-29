<script lang="ts">
  /** The link field: the largest thing on Home, set directly on the page. */
  import { readText } from "@tauri-apps/plugin-clipboard-manager";
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { extractUrls, isUrl } from "$lib/home/librebox-controller";
  import { fittingSize } from "$lib/home/field-size";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import { t } from "$lib/i18n";

  let {
    url = $bindable(""),
    busy = false,
    disabled = false,
    compact = false,
    showSubmit = true,
    inputEl = $bindable(null),
    onInput,
    onSubmit,
  }: {
    url?: string;
    busy?: boolean;
    disabled?: boolean;
    /** Smaller field, once there is something to show below it. */
    compact?: boolean;
    showSubmit?: boolean;
    inputEl?: HTMLInputElement | null;
    onInput?: () => void;
    onSubmit?: () => void;
  } = $props();

  let width = $state(600);
  let hasText = $derived(url.trim().length > 0);
  let isLink = $derived(hasText && extractUrls(url).length > 0);
  let placeholder = $derived($t("home.field_placeholder") as string);

  let size = $derived.by(() => {
    if (isLink) return "link";
    if (hasText) return "words";
    const fits = fittingSize(width, placeholder);
    if (compact) return "words";
    if (width < 300) return "small";
    if (fits >= 88) return "poster";
    if (fits >= 72) return "poster-md";
    if (fits >= 56) return "poster-sm";
    return "words";
  });

  function apply(next: string) {
    url = next;
    onInput?.();
    inputEl?.focus();
  }

  async function pasteFromClipboard() {
    let text = "";
    try {
      text = (await readText()) ?? "";
    } catch {
      try {
        text = await navigator.clipboard.readText();
      } catch {}
    }
    const trimmed = text.trim();
    if (!trimmed || !trimmed.split(/\s+/).some(isUrl)) {
      showToast("info", $t("home.paste_empty") as string);
      inputEl?.focus();
      return;
    }
    apply(trimmed.replace(/\s*\n\s*/g, " "));
  }

  // A one-line input drops line breaks, which would glue pasted links together.
  function onPaste(e: ClipboardEvent) {
    const text = e.clipboardData?.getData("text") ?? "";
    if (!/\n/.test(text.trim())) return;
    e.preventDefault();
    const field = e.currentTarget as HTMLInputElement;
    const flat = text.trim().replace(/\s*\n\s*/g, " ");
    const start = field.selectionStart ?? url.length;
    const end = field.selectionEnd ?? url.length;
    apply(`${url.slice(0, start)}${flat}${url.slice(end)}`);
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === "Enter" && hasText) {
      e.preventDefault();
      onSubmit?.();
    } else if (e.key === "Escape" && hasText) {
      url = "";
      onInput?.();
    }
  }
</script>

<div class="link-field" class:compact class:busy>
  <div class="entry" bind:clientWidth={width}>
    <input
      id="home-link"
      bind:this={inputEl}
      data-home-input
      data-size={size}
      type="text"
      {placeholder}
      aria-label={$t("librebox.placeholder")}
      aria-busy={busy}
      {disabled}
      bind:value={url}
      oninput={onInput}
      onkeydown={onKey}
      onpaste={onPaste}
      autocomplete="off"
      autocorrect="off"
      autocapitalize="off"
      spellcheck="false"
      enterkeyhint="go"
    />
    {#if hasText}
      <button type="button" class="btn btn-icon clear" onclick={() => apply("")} aria-label={$t("common.clear")} title={$t("common.clear")}>
        <LineIcon name="close" size={18} />
      </button>
    {/if}
  </div>
  <!-- Once the page is open it has its own download button. -->
  {#if hasText && !compact}
    <button type="button" class="action" onclick={onSubmit} disabled={!showSubmit} aria-label={$t("home.submit")} title={$t("home.submit")}>
      <LineIcon name="arrowDown" size={28} strokeWidth={2.2} />
    </button>
  {:else if !hasText}
    <button type="button" class="action" onclick={pasteFromClipboard} {disabled}>{$t("home.paste")}</button>
  {/if}
</div>

<style>
  .link-field {
    position: relative;
    display: flex;
    align-items: flex-end;
    gap: var(--space-4);
    border-bottom: 3px solid var(--text);
    transition: border-color var(--duration-base) var(--ease-out);
  }

  .link-field:focus-within {
    border-bottom-color: var(--accent);
  }

  .entry {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  input {
    flex: 1;
    min-width: 0;
    height: 96px;
    padding: 0;
    border: none;
    border-radius: 0;
    background: none;
    color: var(--text);
    font-family: var(--font-display);
    font-weight: 750;
    font-size: var(--text-display);
    letter-spacing: -0.035em;
    outline: none;
    text-overflow: ellipsis;
    caret-color: var(--cta);
  }

  input::placeholder {
    color: var(--text);
    opacity: 1;
  }

  .link-field:focus-within input::placeholder {
    color: var(--text-dim);
  }

  input[data-size="poster"] {
    font-size: var(--text-poster);
  }

  input[data-size="poster-md"] {
    font-size: var(--text-poster-md);
  }

  input[data-size="poster-sm"] {
    font-size: var(--text-poster-sm);
  }

  input[data-size="small"] {
    font-size: var(--text-3xl);
  }

  input[data-size="link"] {
    font-family: var(--font-mono);
    font-size: var(--text-xl);
    font-weight: 500;
    letter-spacing: 0;
  }

  .compact input {
    height: 64px;
    font-size: var(--text-3xl);
  }

  .compact input[data-size="link"] {
    font-size: var(--text-lg);
  }

  .action {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: var(--action-width, 200px);
    height: 72px;
    border: none;
    border-radius: 0;
    background: var(--cta);
    color: var(--on-cta);
    font-family: var(--font-display);
    font-size: var(--text-2xl);
    font-weight: 700;
    letter-spacing: var(--track-tight);
    cursor: pointer;
    transition: background var(--duration-fast) var(--ease-out);
  }

  .action:hover:not(:disabled) {
    background: var(--cta-hover);
  }

  .action:active:not(:disabled) {
    background: var(--cta-press);
  }

  .action:disabled {
    background: var(--cta-soft);
    color: var(--text-muted);
    cursor: default;
  }

  .action:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 3px;
  }

  /* While a link is being checked, a coral stretch runs along the rule. */
  .busy::after {
    content: "";
    position: absolute;
    inset-block-end: -3px;
    inset-inline-start: 0;
    width: 22%;
    height: 3px;
    background: var(--cta);
    animation: run 1.1s var(--ease-in-out) infinite alternate;
  }

  @keyframes run {
    to {
      inset-inline-start: 78%;
    }
  }

  @media (max-width: 620px) {
    .link-field {
      gap: var(--space-3);
    }

    input {
      height: 72px;
    }

    .action {
      width: 104px;
      height: 60px;
      font-size: var(--text-xl);
    }

    input[data-size="link"],
    .compact input[data-size="link"] {
      font-size: var(--text-lg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .busy::after {
      animation: none;
      width: 100%;
    }
  }
</style>
