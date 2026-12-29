<script lang="ts">
  import LineIcon from '$components/icons/LineIcon.svelte';
  import PlatformIcon from '$components/icons/PlatformIcon.svelte';
  import { onMount } from 'svelte';
  import { convertFileSrc } from '@tauri-apps/api/core';
  import {
    getRecords,
    getFilteredRecords,
    isLoading,
    isReconciling,
    getPlatformFilter,
    setPlatformFilter,
    getSearchQuery,
    setSearchQuery,
    getReconcileStats,
    clearReconcileStats,
    getError,
    clearError,
    loadHistory,
    reconcileDisk,
    deleteRecord,
    openFile,
    openFolder,
    formatFileSize,
  } from '$lib/stores/nami_history_store.svelte';
  import { showToast } from '$lib/stores/toast-store.svelte';
  import { t, locale } from '$lib/i18n';
  import type { NamiMediaRecord } from '$lib/api/nami';

  interface Props {
    onSwitchToDownload?: () => void;
  }

  let { onSwitchToDownload }: Props = $props();

  const platforms = [
    { key: 'all', label: '' },
    { key: 'instagram', label: 'Instagram' },
    { key: 'tiktok', label: 'TikTok' },
    { key: 'facebook', label: 'Facebook' },
    { key: 'x', label: 'X' },
  ];

  const BATCH_SIZE = 30;
  let visibleCount = $state(BATCH_SIZE);
  let filteredRecords = $derived(getFilteredRecords());
  let visibleRecords = $derived(filteredRecords.slice(0, visibleCount));
  let sentinelEl = $state<HTMLElement | null>(null);
  let failedImages = $state<Record<string, boolean>>({});

  $effect(() => {
    getPlatformFilter();
    getSearchQuery();
    visibleCount = BATCH_SIZE;
  });

  $effect(() => {
    if (!sentinelEl || visibleCount >= filteredRecords.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          visibleCount = Math.min(filteredRecords.length, visibleCount + BATCH_SIZE);
        }
      },
      { rootMargin: '500px' },
    );

    observer.observe(sentinelEl);
    return () => observer.disconnect();
  });

  onMount(() => {
    loadHistory();
  });

  function formatDate(unixSeconds: number): string {
    if (!unixSeconds) return '';
    const d = new Date(unixSeconds * 1000);
    return d.toLocaleDateString($locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  function isImageFile(path: string): boolean {
    return /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(path);
  }

  async function handleDelete(record: NamiMediaRecord) {
    try {
      await deleteRecord(record.id);
      showToast('info', 'Record removed from history');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast('error', `Failed to remove: ${msg}`);
    }
  }

  async function handleReconcile() {
    try {
      await reconcileDisk();
      const stats = getReconcileStats();
      if (stats) {
        showToast('success', `Reconcile complete: checked ${stats.checked}, cleaned ${stats.removed} missing files`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast('error', `Reconcile failed: ${msg}`);
    }
  }
</script>

<div class="nami-page">
  <div class="nami-head">
    <div class="segmented" role="group" aria-label={$t('nami.platform_aria')}>
      {#each platforms as platform (platform.key)}
        <button
          type="button"
          aria-pressed={getPlatformFilter() === platform.key}
          class="segmented-btn"
          class:active={getPlatformFilter() === platform.key}
          onclick={() => setPlatformFilter(platform.key)}
        >
          {platform.label || $t('nami.platform_all')}
        </button>
      {/each}
    </div>
    <button type="button" class="btn" onclick={handleReconcile} disabled={isReconciling() || isLoading()} title={$t('nami.check_files_hint')}>
      {$t(isReconciling() ? 'nami.checking_files' : 'nami.check_files')}
    </button>
  </div>

  <input
    type="search"
    class="input input-lg input-search"
    value={getSearchQuery()}
    oninput={(e) => setSearchQuery((e.target as HTMLInputElement).value)}
    placeholder={$t('nami.search_history_placeholder')}
    aria-label={$t('nami.search_history_placeholder')}
    autocomplete="off"
    spellcheck="false"
  />

  {#if getError()}
    <div class="notice notice-danger" role="alert">
      <div class="notice-body">{getError()}</div>
      <button type="button" class="btn btn-icon btn-ghost" onclick={clearError} aria-label={$t('common.close')}><LineIcon name="close" size={18} /></button>
    </div>
  {/if}

  {#if getReconcileStats()}
    <div class="notice notice-info" role="status">
      <div class="notice-body">{$t('nami.disk_synced', { checked: getReconcileStats()?.checked ?? 0, removed: getReconcileStats()?.removed ?? 0 })}</div>
      <button type="button" class="btn btn-icon btn-ghost" onclick={clearReconcileStats} aria-label={$t('common.close')}><LineIcon name="close" size={18} /></button>
    </div>
  {/if}

  {#if isLoading()}
    <p class="nami-empty" role="status">{$t('downloads.history_loading')}</p>
  {:else if filteredRecords.length === 0}
    <div>
      <h2>{$t('nami.no_history_yet')}</h2>
      <p class="nami-empty">{$t('nami.history_hint')}</p>
      {#if onSwitchToDownload && getRecords().length === 0}
        <button type="button" class="btn btn-lg btn-primary" onclick={onSwitchToDownload}>{$t('nami.start_download')}</button>
      {/if}
    </div>
  {:else}
    <ul class="nami-list">
      {#each visibleRecords as record (record.id)}
        <li>
          <span class="nami-face">
            {#if isImageFile(record.file_path) && !failedImages[record.id]}
              <img src={convertFileSrc(record.file_path)} alt="" loading="lazy" onerror={() => { failedImages[record.id] = true; }} />
            {:else}
              <LineIcon name={/\.(mp4|mov)$/i.test(record.file_path) ? 'video' : 'image'} size={22} />
            {/if}
          </span>
          <button type="button" class="nami-open" onclick={() => openFile(record.file_path)} title={$t('nami.open_file')}>
            <strong>{record.author ? `@${record.author}` : record.post_id}</strong>
            <span>{[platforms.find((x) => x.key === record.platform)?.label ?? record.platform, formatFileSize(record.file_size), formatDate(record.downloaded_at)].filter(Boolean).join(', ')}</span>
          </button>
          <div class="nami-actions">
            <button type="button" class="btn btn-icon btn-ghost" onclick={() => openFolder(record.file_path)} title={$t('nami.open_folder')} aria-label={$t('nami.open_folder')}>
              <LineIcon name="folder" size={18} />
            </button>
            <button type="button" class="btn btn-icon btn-ghost" onclick={() => handleDelete(record)} title={$t('nami.delete_record')} aria-label={$t('nami.delete_record')}>
              <LineIcon name="close" size={18} />
            </button>
          </div>
        </li>
      {/each}
    </ul>
    {#if visibleCount < filteredRecords.length}
      <div bind:this={sentinelEl} aria-hidden="true"></div>
    {/if}
  {/if}
</div>
