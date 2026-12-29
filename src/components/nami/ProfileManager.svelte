<script lang="ts">
  import LineIcon from '$components/icons/LineIcon.svelte';
  import PlatformIcon from '$components/icons/PlatformIcon.svelte';
  import { onMount } from 'svelte';
  import {
    loadProfiles,
    saveProfile,
    deleteProfile,
    pullCreator,
    pullAllCreators,
    type Profile,
  } from '$lib/api/nami';
  import { showToast } from '$lib/stores/toast-store.svelte';
  import { t, locale } from '$lib/i18n';
  import { getCachedCreator, resolveCreatorMetadata } from '$lib/nami/metadata';
  import { parseProfileUrl } from '$lib/utils/nami_parser';

  interface Props {
    onSelectProfileForDownload?: (url: string) => void;
  }

  let { onSelectProfileForDownload }: Props = $props();

  const platforms = [
    { key: 'instagram', label: 'Instagram' },
    { key: 'tiktok', label: 'TikTok' },
    { key: 'facebook', label: 'Facebook' },
    { key: 'x', label: 'X' },
  ];

  let activePlatform = $state('instagram');
  let profiles = $state<Profile[]>([]);
  let newUrl = $state('');
  let loading = $state(false);
  let error = $state('');
  let syncingProfileUrl = $state<string | null>(null);
  let syncingAll = $state(false);
  let syncFeedback = $state<string | null>(null);
  let profileAvatars = $state<Record<string, string>>({});
  let failedAvatars = $state<Record<string, boolean>>({});

  let requestId = 0;

  function warmProfilesAvatars(list: Profile[]) {
    list.forEach(async (profile) => {
      const target = profile.username || profile.url;
      const cached = getCachedCreator(profile.platform || activePlatform, target);
      if (cached?.avatar) {
        profileAvatars[profile.url] = cached.avatar;
      } else {
        const parsed = parseProfileUrl(profile.url);
        if (parsed.platform !== 'unknown' && parsed.cleanUrl) {
          try {
            const meta = await resolveCreatorMetadata(parsed);
            if (meta?.avatar) {
              profileAvatars[profile.url] = meta.avatar;
            }
          } catch {}
        }
      }
    });
  }

  async function loadPlatformProfiles(targetPlatform = activePlatform) {
    const thisRequest = ++requestId;
    loading = true;
    error = '';
    try {
      const result = await loadProfiles(targetPlatform);
      if (thisRequest !== requestId) return;
      profiles = result;
      warmProfilesAvatars(result);
    } catch (err) {
      if (thisRequest !== requestId) return;
      error = $t('nami.failed_to_load_profiles') as string;
      console.error(err);
    } finally {
      if (thisRequest === requestId) {
        loading = false;
      }
    }
  }

  function errorMessage(err: unknown, fallback: string): string {
    if (typeof err === 'string') return err;
    if (err instanceof Error) return err.message;
    return fallback;
  }

  async function addProfile() {
    const trimmedUrl = newUrl.trim();
    if (!trimmedUrl) {
      error = $t('nami.enter_url_or_username') as string;
      return;
    }
    error = '';
    try {
      await saveProfile(activePlatform, trimmedUrl);
      newUrl = '';
      showToast('success', 'Profile added successfully');
      await loadPlatformProfiles();
    } catch (err) {
      error = errorMessage(err, $t('nami.failed_to_add_profile') as string);
      showToast('error', error);
      console.error(err);
    }
  }

  async function removeProfile(url: string) {
    try {
      await deleteProfile(activePlatform, url);
      showToast('info', 'Profile deleted');
      await loadPlatformProfiles();
    } catch (err) {
      error = errorMessage(err, $t('nami.failed_to_delete_profile') as string);
      showToast('error', error);
      console.error('Failed to delete profile:', err);
    }
  }

  function formatSynced(timestamp?: number | null): string {
    if (!timestamp) return $t('nami.never_downloaded') as string;
    const date = new Date(timestamp * 1000).toLocaleDateString($locale, { month: 'short', day: 'numeric' });
    return $t('nami.last_download', { date }) as string;
  }

  async function handlePull(profile: Profile) {
    syncingProfileUrl = profile.url;
    syncFeedback = null;
    error = '';
    try {
      const res = await pullCreator(profile.url, activePlatform);
      if (res.success) {
        syncFeedback = `Downloaded ${res.files_downloaded} new files from ${profile.username || profile.url}`;
        showToast('success', syncFeedback);
        await loadPlatformProfiles();
      } else {
        error = res.message || 'Download failed';
        showToast('error', error);
      }
    } catch (err) {
      error = errorMessage(err, 'Failed to download profile');
      showToast('error', error);
    } finally {
      syncingProfileUrl = null;
    }
  }

  async function handlePullAll() {
    if (profiles.length === 0 || syncingAll) return;
    syncingAll = true;
    syncFeedback = null;
    error = '';
    try {
      const summary = await pullAllCreators(activePlatform);
      syncFeedback = `Batch download complete: ${summary.total_downloaded} files downloaded across ${summary.succeeded} creators`;
      showToast('success', syncFeedback);
      await loadPlatformProfiles();
    } catch (err) {
      error = errorMessage(err, 'Failed to download all creators');
      showToast('error', error);
    } finally {
      syncingAll = false;
    }
  }

  function switchPlatform(p: string) {
    activePlatform = p;
    loadPlatformProfiles(p);
  }

  onMount(() => {
    loadPlatformProfiles(activePlatform);
  });
</script>

<div class="nami-page">
  <div class="segmented" role="group" aria-label={$t('nami.platform_aria')}>
    {#each platforms as platform (platform.key)}
      <button
        type="button"
        aria-pressed={activePlatform === platform.key}
        class="segmented-btn"
        class:active={activePlatform === platform.key}
        onclick={() => switchPlatform(platform.key)}
      >
        {platform.label}
      </button>
    {/each}
  </div>

  <div class="add">
    <input
      class="input input-lg"
      type="text"
      bind:value={newUrl}
      placeholder={$t('nami.profile_placeholder')}
      aria-label={$t('nami.profile_url_aria')}
      onkeydown={(e) => e.key === 'Enter' && addProfile()}
      autocomplete="off"
      spellcheck="false"
    />
    <button type="button" class="btn btn-lg btn-primary" onclick={addProfile} disabled={!newUrl.trim() || loading}>{$t('nami.add')}</button>
  </div>

  {#if error}
    <div class="notice notice-danger" role="alert"><div class="notice-body">{error}</div></div>
  {/if}

  {#if syncFeedback}
    <div class="notice notice-success" role="status">
      <div class="notice-body">{syncFeedback}</div>
      <button type="button" class="btn btn-icon btn-ghost" onclick={() => (syncFeedback = null)} aria-label={$t('common.close')}><LineIcon name="close" size={18} /></button>
    </div>
  {/if}

  <div class="nami-head">
    <h2>{$t('nami.saved_profiles_aria')}</h2>
    {#if profiles.length > 0}
      <button type="button" class="btn" onclick={handlePullAll} disabled={syncingAll}>
        {$t(syncingAll ? 'nami.downloading' : 'nami.sync_all_creators')}
      </button>
    {/if}
  </div>

  {#if loading}
    <p class="nami-empty" role="status">{$t('nami.loading_profiles')}</p>
  {:else if profiles.length === 0}
    <p class="nami-empty">{$t('nami.no_profiles_yet')}</p>
  {:else}
    <ul class="nami-list">
      {#each profiles as profile (profile.url)}
        {@const avatarSrc = profileAvatars[profile.url] || getCachedCreator(profile.platform || activePlatform, profile.username || profile.url)?.avatar}
        <li>
          <span class="nami-face">
            {#if avatarSrc && !failedAvatars[profile.url]}
              <img src={avatarSrc} alt="" referrerpolicy="no-referrer" onerror={() => { failedAvatars[profile.url] = true; delete profileAvatars[profile.url]; }} />
            {:else}
              <PlatformIcon platform={activePlatform} size={22} />
            {/if}
          </span>
          <button type="button" class="nami-open" onclick={() => onSelectProfileForDownload?.(profile.url)}>
            <strong>{profile.username || profile.url}</strong>
            <span>{formatSynced(profile.last_pulled_at)}</span>
          </button>
          <div class="nami-actions">
            <button type="button" class="btn" onclick={() => handlePull(profile)} disabled={syncingProfileUrl === profile.url}>
              {$t(syncingProfileUrl === profile.url ? 'nami.syncing_creator' : 'nami.sync_creator')}
            </button>
            <button type="button" class="btn btn-icon btn-ghost" title={$t('nami.remove')} aria-label={$t('nami.remove_profile_aria', { name: profile.username || profile.url })} onclick={() => removeProfile(profile.url)}>
              <LineIcon name="close" size={18} />
            </button>
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .add {
    display: flex;
    gap: var(--space-2);
  }

  .add .input {
    flex: 1;
    min-width: 0;
  }
</style>
