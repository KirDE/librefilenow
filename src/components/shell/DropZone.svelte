<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { invoke } from "@tauri-apps/api/core";
  import { getCurrentWebview } from "@tauri-apps/api/webview";
  import { onMount } from "svelte";
  import { collectDrop, type Dropped } from "$lib/drop/collect";
  import { t } from "$lib/i18n";
  import { queueExternalPrefill } from "$lib/stores/external-url-store.svelte";
  import { showToast } from "$lib/stores/toast-store.svelte";

  let over = $state(false);
  // A drag that starts inside the page, such as reordering the queue, is not ours.
  let internal = false;
  let depth = 0;

  async function accept(dropped: Dropped) {
    over = false;
    const links = await collectDrop(dropped, (path) => invoke<string[]>("parse_batch_file", { path }));
    if (links.length === 0) {
      showToast("info", $t("drop.nothing") as string);
      return;
    }
    queueExternalPrefill({ action: "prefill", url: links.join(" "), urls: links, source: "drop" });
    if (page.url.pathname !== "/") void goto("/");
  }

  function carriesLinks(e: DragEvent): boolean {
    const types = e.dataTransfer?.types ?? [];
    return !internal && ["Files", "text/uri-list", "text/plain"].some((type) => types.includes(type));
  }

  function onDragEnter(e: DragEvent) {
    if (!carriesLinks(e)) return;
    depth += 1;
    over = true;
  }

  function onDragLeave(e: DragEvent) {
    if (!carriesLinks(e)) return;
    depth = Math.max(0, depth - 1);
    if (depth === 0) over = false;
  }

  function onDragOver(e: DragEvent) {
    if (!carriesLinks(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  }

  async function onDrop(e: DragEvent) {
    depth = 0;
    if (!carriesLinks(e) || !e.dataTransfer) return;
    const field = (e.target as HTMLElement | null)?.closest?.("input, textarea");
    e.preventDefault();
    const data = e.dataTransfer;
    const text = data.getData("text/uri-list") || data.getData("text/plain");
    // Text dropped on another field belongs to that field.
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
      if (field.id !== "home-link" && text && data.files.length === 0) {
        over = false;
        field.setRangeText(text);
        field.dispatchEvent(new Event("input", { bubbles: true }));
        return;
      }
    }
    const lists = [...data.files].filter((file) => /\.txt$/i.test(file.name));
    const contents = await Promise.all(lists.map((file) => file.text()));
    await accept({ texts: [...contents, text] });
  }

  onMount(() => {
    // Files reach the page with their path only through Tauri's own event.
    let unlisten: (() => void) | undefined;
    let gone = false;
    try {
      getCurrentWebview()
        .onDragDropEvent(({ payload }) => {
          if (payload.type === "enter") over = payload.paths.length > 0;
          else if (payload.type === "leave") over = false;
          else if (payload.type === "drop" && payload.paths.length > 0) void accept({ paths: payload.paths });
        })
        .then((stop) => (gone ? stop() : (unlisten = stop)))
        .catch(() => {});
    } catch {
      // Outside Tauri only the browser events above exist.
    }
    return () => {
      gone = true;
      unlisten?.();
    };
  });
</script>

<svelte:window
  ondragstart={() => (internal = true)}
  ondragend={() => (internal = false)}
  ondragenter={onDragEnter}
  ondragleave={onDragLeave}
  ondragover={onDragOver}
  ondrop={onDrop}
/>

{#if over}
  <div class="drop" role="status">
    <strong>{$t("drop.title")}</strong>
    <span>{$t("drop.accepts")}</span>
  </div>
{/if}

<style>
  .drop {
    position: fixed;
    inset: 0;
    z-index: 400;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: var(--space-3);
    padding: clamp(var(--space-5), 5vw, 64px);
    /* The dots of the home print, larger towards the top. */
    background:
      radial-gradient(circle, color-mix(in srgb, var(--on-accent) 34%, transparent) 0 3.4px, transparent 4px) 0 0 / 18px 18px,
      var(--accent);
    color: var(--on-accent);
    pointer-events: none;
    animation: ink-in var(--duration-base) var(--ease-out);
  }

  strong,
  span {
    align-self: flex-start;
    padding-inline: var(--space-3);
    margin-inline-start: calc(-1 * var(--space-3));
    background: var(--accent);
  }

  strong {
    font-family: var(--font-display);
    font-size: var(--text-poster);
    line-height: var(--leading-poster);
    font-weight: 750;
    letter-spacing: -0.05em;
  }

  span {
    font-size: var(--text-xl);
    line-height: 1.5;
  }

  @keyframes ink-in {
    from {
      opacity: 0;
    }
  }

  @media (max-width: 560px) {
    strong {
      font-size: var(--text-poster-sm);
    }

    span {
      font-size: var(--text-lg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .drop {
      animation: none;
    }
  }
</style>
