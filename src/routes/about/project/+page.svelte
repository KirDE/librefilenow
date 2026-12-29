<script lang="ts">
  import { open } from "@tauri-apps/plugin-shell";
  import { t } from "$lib/i18n";

  const REPOS = {
    libreget: "https://github.com/OpenSelena/libreget",
    omniget: "https://github.com/tonhowtf/omniget",
  };
  const FEATURES = ["platforms", "hotmart", "progress", "themes", "i18n", "tech"];

  function openRepo(e: MouseEvent, url: string) {
    e.preventDefault();
    void open(url);
  }
</script>

<div class="project">
  <h1>{$t("about.card_project_title")}</h1>
  <p class="lead">{$t("about.description")} {$t("about.based_on")}</p>
  <p class="links">
    <a href={REPOS.libreget} onclick={(e) => openRepo(e, REPOS.libreget)}>LibreGet, OpenSelena</a>
    <a href={REPOS.omniget} onclick={(e) => openRepo(e, REPOS.omniget)}>OmniGet, tonhowtf</a>
  </p>

  <section>
    <h2>{$t("about.features_title")}</h2>
    <ul>
      {#each FEATURES as feature (feature)}<li>{$t(`about.feature_${feature}`)}</li>{/each}
    </ul>
    <img src="/mascot/penguin.png" alt={$t("about.mascot_alt")} width="128" height="128" />
  </section>
</div>

<style>
  .lead {
    max-width: 60ch;
    margin: var(--space-3) 0;
    font-size: var(--text-md);
    line-height: 1.5;
    color: var(--text-muted);
  }

  .links {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-5);
    margin: 0 0 var(--space-6);
    font-size: var(--text-md);
  }

  .links a {
    color: var(--accent-hi);
    font-weight: 600;
    text-underline-offset: 4px;
  }

  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-2) var(--space-6);
    padding-block-start: var(--space-4);
    border-top: 3px solid var(--text);
  }

  h2 {
    grid-column: 1 / -1;
    margin: 0;
    font-size: var(--text-xl);
    line-height: var(--leading-xl);
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  ul {
    max-width: 68ch;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    padding-block: var(--space-2);
    border-top: var(--hairline) solid var(--separator);
    font-size: var(--text-md);
    line-height: 1.5;
  }

  li:first-child {
    border-top: none;
  }

  img {
    align-self: end;
  }

  @container about (max-width: 560px) {
    section {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
