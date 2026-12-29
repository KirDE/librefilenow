<script lang="ts">
  import DownloadManager from '$components/nami/DownloadManager.svelte';
  import ProfileManager from '$components/nami/ProfileManager.svelte';
  import HistoryManager from '$components/nami/HistoryManager.svelte';
  import SettingsManager from '$components/nami/SettingsManager.svelte';
  import { setToolbar } from '$lib/stores/toolbar-store.svelte';
  import { setDraft } from '$lib/stores/nami_download_store.svelte';
  import { t } from '$lib/i18n';

  type TabKey = 'download' | 'profiles' | 'history' | 'settings';

  let activeTab = $state<TabKey>('download');

  $effect(() => {
    return setToolbar({
      segments: [
        { id: 'download', label: $t('nami.tab_download') },
        { id: 'profiles', label: $t('nami.tab_profiles') },
        { id: 'history', label: $t('nami.tab_history') },
        { id: 'settings', label: $t('nami.tab_settings') },
      ],
      activeSegment: activeTab,
      onSegment: (id) => {
        activeTab = id as TabKey;
      },
    });
  });

  function switchTab(tab: TabKey) {
    activeTab = tab;
  }
</script>

<svelte:head>
  <title>{$t('nami.page_title')}</title>
</svelte:head>

<div class="nami-container">
  <div class="nami-content" role="tabpanel" id="tabpanel-{activeTab}">
    {#if activeTab === 'download'}
      <DownloadManager
        onSwitchToProfiles={() => switchTab('profiles')}
        onSwitchToSettings={() => switchTab('settings')}
      />
    {:else if activeTab === 'profiles'}
      <ProfileManager
        onSelectProfileForDownload={(profileUrl) => {
          setDraft({ url: profileUrl, selectedProfileUrl: profileUrl });
          switchTab('download');
        }}
      />
    {:else if activeTab === 'history'}
      <HistoryManager onSwitchToDownload={() => switchTab('download')} />
    {:else}
      <SettingsManager />
    {/if}
  </div>
</div>

<style>
  .nami-container {
    flex: 1;
    min-height: 0;
    width: 100%;
    overflow-y: auto;
    overscroll-behavior-y: contain;
  }

  .nami-content {
    width: 100%;
    max-width: 1040px;
    padding: var(--space-4) clamp(var(--space-4), 5cqw, 56px) var(--space-7);
  }
</style>
