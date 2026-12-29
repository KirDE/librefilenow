<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import { t } from "$lib/i18n";
  import { pluginInvoke } from "$lib/plugin-invoke";
  import DialogContainer from "$components/dialog/DialogContainer.svelte";

  type Section = {
    id: number;
    index: number;
    title: string;
    lecture_count: number;
    video_count: number;
    drm_video_count: number;
  };

  type Curriculum = {
    course_id: number;
    title: string;
    total_lectures: number;
    sections: Section[];
  };

  let {
    courseId = $bindable<number | string | null>(null),
    courseName = "",
    command,
    onConfirm,
  }: {
    courseId?: number | string | null;
    courseName?: string;
    command: string;
    onConfirm: (sectionIds: number[]) => void;
  } = $props();

  let isOpen = $derived(courseId !== null);
  let loading = $state(false);
  let error = $state("");
  let curriculum = $state<Curriculum | null>(null);
  let selected = $state<Set<number>>(new Set());
  let loadedFor = $state<number | string | null>(null);

  let selectedCount = $derived(selected.size);
  let selectedLectures = $derived(
    curriculum?.sections.filter((s) => selected.has(s.id)).reduce((n, s) => n + s.lecture_count, 0) ?? 0,
  );
  let allSelected = $derived(curriculum !== null && selectedCount === curriculum.sections.length);

  $effect(() => {
    if (courseId !== null && courseId !== loadedFor) {
      loadedFor = courseId;
      void load(courseId);
    }
  });

  async function load(id: number | string) {
    loading = true;
    error = "";
    curriculum = null;
    selected = new Set();
    try {
      const result = await pluginInvoke<Curriculum>("courses", command, { courseId: Number(id) });
      if (courseId !== id) return;
      curriculum = result;
      selected = new Set(result.sections.map((s) => s.id));
    } catch (e: unknown) {
      error = typeof e === "string" ? e : e instanceof Error ? e.message : ($t("common.error") as string);
    } finally {
      loading = false;
    }
  }

  function toggle(id: number) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    selected = next;
  }

  function setAll(on: boolean) {
    selected = on ? new Set(curriculum?.sections.map((s) => s.id) ?? []) : new Set();
  }

  function close() {
    courseId = null;
    loadedFor = null;
    curriculum = null;
    error = "";
  }

  function confirm() {
    if (!curriculum || selectedCount === 0) return;
    const ids = allSelected ? [] : curriculum.sections.filter((s) => selected.has(s.id)).map((s) => s.id);
    onConfirm(ids);
    close();
  }
</script>

<DialogContainer bind:isOpen onClose={close} titleId="course-sections-title">
  <div class="sheet-head">
    <h2 id="course-sections-title" class="sheet-title">{courseName || $t("courses.sections_title")}</h2>
    <button type="button" class="btn btn-icon btn-ghost" onclick={close} aria-label={$t("common.close")}>
      <LineIcon name="close" size={18} />
    </button>
  </div>

  <div class="sheet-body">
    {#if loading}
      <p role="status">{$t("courses.sections_loading")}</p>
    {:else if error}
      <div class="notice notice-danger" role="alert">
        <div class="notice-body">{$t("courses.sections_load_failed")} <code>{error}</code></div>
        <button type="button" class="btn" onclick={() => courseId !== null && load(courseId)}>{$t("common.retry")}</button>
      </div>
    {:else if curriculum}
      <div class="count">
        <span>{$t("courses.sections_selected", { sections: selectedCount, total: curriculum.sections.length, lectures: selectedLectures })}</span>
        <button type="button" class="btn btn-ghost" onclick={() => setAll(!allSelected)}>
          {$t(allSelected ? "courses.sections_select_none" : "courses.sections_select_all")}
        </button>
      </div>
      <ul>
        {#each curriculum.sections as section (section.id)}
          <li>
            <label>
              <input type="checkbox" class="checkbox" checked={selected.has(section.id)} onchange={() => toggle(section.id)} />
              <span class="index">{section.index}</span>
              <span class="text">
                <strong>{section.title}</strong>
                <span>
                  {$t("courses.sections_lectures", { count: section.lecture_count })}{#if section.drm_video_count > 0},
                    <span class="drm">{$t("courses.sections_drm", { count: section.drm_video_count })}</span>{/if}
                </span>
              </span>
            </label>
          </li>
        {/each}
      </ul>
    {/if}
  </div>

  <div class="sheet-foot">
    <button type="button" class="btn btn-lg" onclick={close}>{$t("common.cancel")}</button>
    <button type="button" class="btn btn-lg btn-primary" onclick={confirm} disabled={loading || !curriculum || selectedCount === 0}>
      {selectedCount === 0
        ? $t("courses.sections_none_selected")
        : allSelected
          ? $t("courses.sections_download_all")
          : $t("courses.sections_download", { count: selectedCount })}
    </button>
  </div>
</DialogContainer>

<style>
  p {
    margin: 0;
    color: var(--text-muted);
  }

  code {
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    overflow-wrap: anywhere;
    user-select: text;
  }

  .count {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    color: var(--text-muted);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    border-top: 3px solid var(--text);
  }

  li {
    border-bottom: var(--hairline) solid var(--separator);
  }

  label {
    display: grid;
    grid-template-columns: auto 2.5ch minmax(0, 1fr);
    align-items: center;
    gap: var(--space-3);
    padding-block: var(--space-2);
    cursor: pointer;
  }

  .index {
    text-align: end;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .text {
    display: grid;
    min-width: 0;
  }

  strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
  }

  .text > span {
    font-size: var(--text-base);
    color: var(--text-muted);
  }

  .drm {
    color: var(--warning);
  }
</style>
