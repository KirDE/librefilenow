<script lang="ts">
  import { t } from "$lib/i18n";

  const SECTIONS = ["terms", "legal", "responsibility", "mascot", "license"];
</script>

<h1>{$t("about.tab.terms")}</h1>
<dl>
  {#each SECTIONS as id (id)}
    <div>
      <dt>{$t(`about.${id}_title`)}</dt>
      <dd>{$t(`about.${id}_text`)}</dd>
    </div>
  {/each}
</dl>

<style>
  dl {
    margin: var(--space-5) 0 0;
    border-top: 3px solid var(--text);
  }

  div {
    display: grid;
    grid-template-columns: minmax(0, 15rem) minmax(0, 68ch);
    gap: var(--space-1) var(--space-6);
    padding-block: var(--space-4);
    border-top: var(--hairline) solid var(--separator);
  }

  div:first-child {
    border-top: none;
  }

  dt {
    font-family: var(--font-display);
    font-size: var(--text-lg);
    line-height: 1.25;
    font-weight: 700;
    letter-spacing: var(--track-tight);
  }

  dd {
    margin: 0;
    font-size: var(--text-md);
    line-height: 1.55;
    color: var(--text-muted);
    user-select: text;
  }

  @container about (max-width: 640px) {
    div {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
