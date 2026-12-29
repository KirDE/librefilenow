<script lang="ts">
    import HalftoneField from "$components/home/HalftoneField.svelte";
    import type { HalftoneScene } from "$lib/home/halftone";
    import { t } from "$lib/i18n";
    import { getVersion } from "@tauri-apps/api/app";
    import { open } from "@tauri-apps/plugin-shell";
    import { BUILD_INFO } from "$lib/build-info";

    const ARROW: HalftoneScene = { kind: "idle", glyph: "arrow", progress: 0 };
    let print = $state<HTMLElement | null>(null);
    let version = $state("");

    $effect(() => {
        getVersion().then(v => { version = v; }).catch(() => {});
    });

    const buildDetails = $derived(
        [BUILD_INFO.commitShort, BUILD_INFO.branch, BUILD_INFO.date]
            .filter((part) => part && part !== "unknown")
            .join(", ")
    );

    async function openAuthorGithub(e: Event) {
        e.preventDefault();
        await open("https://github.com/OpenSelena");
    }

    async function openProjectGithub(e: Event) {
        e.preventDefault();
        await open("https://github.com/OpenSelena/libreget");
    }

    async function openTelegram(e: Event) {
        e.preventDefault();
        await open("https://t.me/OpenSelena");
    }
</script>

<div class="overview">
    <HalftoneField scene={ARROW} slot={print} still />
    <div class="print" bind:this={print}></div>

    <div class="words">
        <h2>LibreGet</h2>
        <p class="tagline">{$t("about.tagline")}</p>
        <p>{$t("about.based_on")}</p>
        <div class="links">
            <a href="https://github.com/OpenSelena/libreget" target="_blank" rel="noopener" class="btn btn-xl btn-primary" onclick={openProjectGithub}>{$t("about.source")}</a>
            <a href="https://t.me/OpenSelena" target="_blank" rel="noopener" class="btn btn-xl" onclick={openTelegram}>Telegram</a>
        </div>
        <footer>
            <span>{$t("about.credit")} (<a href="https://github.com/OpenSelena" onclick={openAuthorGithub}>@OpenSelena</a>)</span>
            {#if version}<span>{$t("about.version")} {version}{#if buildDetails}, <code>{buildDetails}</code>{/if}</span>{/if}
        </footer>
    </div>
</div>

<style>
    .overview {
        position: relative;
        flex: 1;
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 0.9fr);
        gap: var(--space-6);
        align-items: end;
        isolation: isolate;
    }

    /* The words knock the print out, so no dot sits behind a letter. */
    .words > :not(.links),
    .links a:not(:global(.btn-primary)) {
        justify-self: start;
        background: var(--pane-bg);
    }

    .print {
        order: 2;
        align-self: stretch;
        min-height: 320px;
    }

    .words {
        position: relative;
        display: grid;
        gap: var(--space-3);
    }

    h2 {
        margin: 0;
        font-size: var(--text-poster);
        line-height: normal;
        font-weight: 750;
        letter-spacing: -0.05em;
    }

    p {
        max-width: 46ch;
        margin: 0;
        font-size: var(--text-md);
        line-height: 1.5;
        color: var(--text-muted);
    }

    .tagline {
        font-size: var(--text-xl);
        line-height: var(--leading-xl);
        color: var(--text);
    }

    .links {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-2);
        padding-block: var(--space-3);
    }

    .links a {
        text-decoration: none;
    }

    footer {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-1) var(--space-4);
        padding-block-start: var(--space-3);
        border-top: var(--hairline) solid var(--separator);
        font-size: var(--text-base);
        color: var(--text-muted);
    }

    footer a {
        color: var(--accent-hi);
    }

    footer code {
        font-family: var(--font-mono);
        font-size: var(--text-sm);
        user-select: all;
    }

    @container about (max-width: 640px) {
        .overview {
            grid-template-columns: minmax(0, 1fr);
            grid-template-rows: minmax(220px, 1fr) auto;
        }

        .print {
            order: 0;
            min-height: 220px;
        }

        h2 {
            font-size: var(--text-poster-sm);
        }
    }
</style>
