<script lang="ts">
  import LineIcon from "$components/icons/LineIcon.svelte";
  import type { LineIconName } from "$lib/icons/line-icons";
  import { t } from "$lib/i18n";

  type Mode = "auto" | "audio" | "mute";

  let { downloadMode = $bindable("auto" as Mode), onChange = undefined }: { downloadMode?: Mode; onChange?: () => void } = $props();

  const MODES: { id: Mode; key: string; icon: LineIconName }[] = [
    { id: "auto", key: "librebox.mode_auto", icon: "video" },
    { id: "audio", key: "librebox.mode_audio", icon: "audio" },
    { id: "mute", key: "librebox.mode_mute", icon: "muted" },
  ];
</script>

<div class="segmented segmented-lg" role="group">
  {#each MODES as mode (mode.id)}
    <button
      type="button"
      class="segmented-btn"
      class:active={downloadMode === mode.id}
      aria-pressed={downloadMode === mode.id}
      onclick={() => {
        downloadMode = mode.id;
        onChange?.();
      }}
    >
      <LineIcon name={mode.icon} size={16} />
      {$t(mode.key)}
    </button>
  {/each}
</div>
