<script lang="ts">
  import { t } from "$lib/i18n";

  let {
    choice = $bindable("video"),
    isMix = false,
    onChoose,
  }: {
    choice?: "video" | "list";
    isMix?: boolean;
    onChoose?: (next: "video" | "list") => void;
  } = $props();

  function select(next: "video" | "list") {
    choice = next;
    onChoose?.(next);
  }
</script>

<fieldset>
  <legend>{$t(isMix ? "librebox.video_or_list_mix" : "librebox.video_or_list")}</legend>
  <div class="segmented segmented-lg">
    <button type="button" class="segmented-btn" class:active={choice === "video"} aria-pressed={choice === "video"} onclick={() => select("video")}>
      {$t("librebox.video_or_list_video")}
    </button>
    <button type="button" class="segmented-btn" class:active={choice === "list"} aria-pressed={choice === "list"} onclick={() => select("list")}>
      {$t(isMix ? "librebox.video_or_list_mix_list" : "librebox.video_or_list_list")}
    </button>
  </div>
</fieldset>

<style>
  fieldset {
    margin: 0;
    padding: 0;
    border: none;
  }

  legend {
    padding: 0 0 var(--space-2);
    font-size: var(--text-md);
    font-weight: 600;
  }
</style>
