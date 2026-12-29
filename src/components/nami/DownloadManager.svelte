<script lang="ts">
  import LineIcon from '$components/icons/LineIcon.svelte';
  import PlatformIcon from '$components/icons/PlatformIcon.svelte';
  import {
    loadProfiles,
    saveProfile,
    deleteProfile,
    httpFetch,
    type NamiDownloadOptions,
    type Profile,
  } from '$lib/api/nami';
  import {
    isActive,
    isCancelling,
    getFilesDownloaded,
    getStage,
    getStageIndex,
    getStageTotal,
    getLastMessage,
    getStatus,
    getStatusType,
    getStatusDetail,
    clearStatus as clearStoreStatus,
    startDownload as startStoreDownload,
    stopDownload as stopStoreDownload,
    getDraft,
    setDraft,
  } from '$lib/stores/nami_download_store.svelte';
  import {
    getOutputDir,
    getCookiesFile,
    getBrowserCookies,
    loadSettings,
  } from '$lib/stores/nami_settings_store.svelte';
  import {
    ensureDependenciesChecked,
    getDependencyStatus,
    isCheckingDependencies,
  } from '$lib/stores/nami_deps_store.svelte';
  import { showToast } from '$lib/stores/toast-store.svelte';
  import { parseProfileUrl, type ParsedProfile } from '$lib/utils/nami_parser';
  import { namiStageLabel, namiStatusMessage, type NamiTranslate } from '$lib/nami/i18n';
  import { resolveCreatorMetadata, getCachedCreator } from '$lib/nami/metadata';
  import { onMount, onDestroy } from 'svelte';
  import { goto } from '$app/navigation';
  import { t } from '$lib/i18n';
  import { pluralKey } from '$lib/home/plural';

  interface Props {
    onSwitchToProfiles?: () => void;
    onSwitchToSettings?: () => void;
  }

  let { onSwitchToProfiles, onSwitchToSettings }: Props = $props();

  const tr: NamiTranslate = (key, values) => $t(key, values) as string;

  const initialDraft = getDraft();
  let url = $state(initialDraft.url);
  let contentType = $state(initialDraft.contentType || 'all');
  let selectedProfileUrl = $state<string | null>(initialDraft.selectedProfileUrl);
  let since = $state(initialDraft.since || '');
  let itemLimit = $state<number | null>(initialDraft.limit ?? null);
  let resumeCheckpoint = $state(initialDraft.resume ?? true);
  let writeMetadata = $state(initialDraft.writeMetadata ?? false);
  let skipReplies = $state(initialDraft.skipReplies ?? true);

  onDestroy(() => {
    setDraft({
      url,
      contentType,
      selectedProfileUrl,
      since,
      limit: itemLimit,
      resume: resumeCheckpoint,
      writeMetadata,
      skipReplies,
    });
  });

  function buildDownloadConfig(platform?: string) {
    const downloadOptions: NamiDownloadOptions = {
      since: since || null,
      limit: itemLimit,
      resume: resumeCheckpoint,
      write_metadata: writeMetadata,
    };
    return {
      skipReplies: platform === 'x' ? skipReplies : undefined,
      downloadOptions,
    };
  }

  interface CreatorInfo {
    platform: string;
    platformName: string;
    name: string;
    handle: string;
    meta: string;
    avatar: string;
    url: string;
  }

  let savedProfiles = $state<Array<Profile & { _platformLabel?: string }>>([]);
  let currentCreator = $state<CreatorInfo | null>(null);
  let avatarError = $state(false);
  let failedAvatars = $state<Record<string, boolean>>({});
  let isResolvingMeta = $state(false);
  let profileAvatars = $state<Record<string, string>>({});
  let urlInputEl = $state<HTMLInputElement | null>(null);

  let downloading = $derived(isActive());
  let cancelling = $derived(isCancelling());
  let filesDownloaded = $derived(getFilesDownloaded());
  let stage = $derived(getStage());
  let stageIndex = $derived(getStageIndex());
  let stageTotal = $derived(getStageTotal());
  let lastMessage = $derived(getLastMessage());
  let status = $derived(getStatus());
  let statusType = $derived(getStatusType());
  let statusDetail = $derived(getStatusDetail());

  let outputDir = $derived(getOutputDir());
  let cookiesFile = $derived(getCookiesFile());
  let browserCookies = $derived(getBrowserCookies());
  let hasCookies = $derived(Boolean(cookiesFile.trim() || (browserCookies && browserCookies !== 'none')));
  let missingOutputDir = $derived(!outputDir.trim());
  let needsCookiesWarning = $derived(
    (contentType === 'stories' || contentType === 'highlights') && !hasCookies
  );

  let parsed = $derived(parseProfileUrl(url.trim()));
  let isSupported = $derived(parsed.platform !== 'unknown');
  let isInstagram = $derived(parsed.platform === 'instagram');
  let platformMismatch = $derived(
    (contentType === 'stories' || contentType === 'highlights') && !isInstagram
  );

  let depStatus = $derived(getDependencyStatus());
  let depChecking = $derived(isCheckingDependencies());

  let isSaved = $derived.by(() => {
    if (!currentCreator) return false;
    const clean = currentCreator.url.toLowerCase().trim();
    return savedProfiles.some((p) => p.url.toLowerCase().trim() === clean);
  });

  onMount(async () => {
    await loadSettings();
    await loadSavedProfiles();
    await ensureDependenciesChecked();
    if (url.trim()) {
      handleUrlChange(url.trim());
    }
  });

  async function loadSavedProfiles() {
    try {
      const platformLabels: Record<string, string> = {
        instagram: 'Instagram',
        tiktok: 'TikTok',
        facebook: 'Facebook',
        x: 'X',
      };
      const results = await Promise.all(
        Object.keys(platformLabels).map(async (platform) => {
          const profiles = await loadProfiles(platform);
          return profiles.map((p) => ({ ...p, _platformLabel: platformLabels[platform] }));
        })
      );
      savedProfiles = results.flat();
      savedProfiles.forEach(async (profile) => {
        const target = profile.username || profile.url;
        const cached = getCachedCreator(profile.platform, target);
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
    } catch (error) {
      console.error('Failed to load profiles:', error);
    }
  }

  function handleUrlChange(val: string) {
    url = val;
    avatarError = false;
    const trimmed = val.trim();

    if (!trimmed) {
      currentCreator = null;
      setDraft({ url: '', contentType, selectedProfileUrl: null });
      return;
    }

    const p = parseProfileUrl(trimmed);
    if (p.platform === 'unknown' || !p.cleanUrl) {
      currentCreator = null;
      return;
    }

    const platformLabels: Record<string, string> = {
      instagram: 'Instagram',
      tiktok: 'TikTok',
      facebook: 'Facebook',
      x: 'X',
    };
    const platName = platformLabels[p.platform] || p.platform;
    const handle = p.username ? `@${p.username}` : p.cleanUrl;
    let name = p.username ? p.username : platName;
    let meta = `${handle}, ${platName}`;
    let avatar = '';

    const target = p.username || p.cleanUrl;
    const cached = getCachedCreator(p.platform, target);
    if (cached) {
      if (cached.name) name = cached.name;
      if (cached.meta) meta = cached.meta;
      if (cached.avatar) avatar = cached.avatar;
    }

    currentCreator = {
      platform: p.platform,
      platformName: platName,
      name,
      handle,
      meta,
      avatar,
      url: p.cleanUrl,
    };

    setDraft({ url: p.cleanUrl, contentType, selectedProfileUrl: p.cleanUrl });

    // Asynchronously enrich metadata & real avatar without blocking
    enrichCreatorInfo(p);
  }

  async function enrichCreatorInfo(p: ParsedProfile) {
    if (!currentCreator?.avatar) {
      isResolvingMeta = true;
    }
    try {
      const meta = await resolveCreatorMetadata(p);
      if (meta && currentCreator && currentCreator.url === p.cleanUrl) {
        currentCreator = {
          ...currentCreator,
          name: meta.name || currentCreator.name,
          meta: meta.meta || currentCreator.meta,
          avatar: meta.avatar || currentCreator.avatar,
        };
      }
    } catch {
      // Fallback remains active
    } finally {
      isResolvingMeta = false;
    }
  }

  async function handlePaste() {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        handleUrlChange(text.trim());
      }
    } catch {
      showToast('error', 'Clipboard permission was not granted');
    }
  }

  function clearUrl() {
    url = '';
    selectedProfileUrl = null;
    currentCreator = null;
    handleUrlChange('');
    urlInputEl?.focus();
  }

  async function toggleSaveProfile() {
    if (!currentCreator) return;
    const targetUrl = currentCreator.url;
    const platform = currentCreator.platform;

    try {
      if (isSaved) {
        await deleteProfile(platform, targetUrl);
        showToast('info', `Profile removed: ${currentCreator.name}`);
      } else {
        await saveProfile(platform, targetUrl);
        showToast('success', `Profile saved: ${currentCreator.name}`);
      }
      await loadSavedProfiles();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast('error', `Failed to update profile: ${msg}`);
    }
  }

  async function handleDeleteSavedProfile(p: Profile) {
    try {
      await deleteProfile(p.platform, p.url);
      showToast('info', `Removed ${p.username || p.url}`);
      await loadSavedProfiles();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast('error', `Failed to delete profile: ${msg}`);
    }
  }

  function loadProfileDirectly(profileUrl: string) {
    handleUrlChange(profileUrl);
  }

  async function triggerDownloadForProfile(p: Profile & { _platformLabel?: string }) {
    if (missingOutputDir) {
      showToast('error', 'Output directory is not set. Please configure in Settings.');
      return;
    }
    const cached = getCachedCreator(p.platform, p.username || p.url);
    const creatorMeta = cached
      ? {
          name: cached.name,
          handle: cached.handle,
          avatar: cached.avatar,
          platform: cached.platform,
          platformName: cached.platformName,
        }
      : {
          name: p.username || p.url,
          handle: p.username ? `@${p.username}` : p.url,
          platform: p.platform,
          platformName: p._platformLabel || p.platform,
        };

    try {
      void startStoreDownload(
        p.url,
        outputDir,
        cookiesFile,
        contentType,
        creatorMeta,
        buildDownloadConfig(p.platform),
      );
      showToast('info', `Added ${p.username || p.url} to downloads`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast('error', `Failed to start download: ${msg}`);
    }
  }

  async function startDownload() {
    const downloadUrl = currentCreator?.url || url.trim();
    if (!downloadUrl || missingOutputDir || needsCookiesWarning || platformMismatch) {
      return;
    }

    const creatorSnapshot = currentCreator ? { ...currentCreator } : null;
    const downloadConfig = buildDownloadConfig(currentCreator?.platform || parsed.platform);

    try {
      void startStoreDownload(
        downloadUrl,
        outputDir,
        cookiesFile,
        contentType,
        creatorSnapshot,
        downloadConfig,
      );
      showToast('info', $t('librebox.added_to_downloads') || 'Added to downloads');
      url = '';
      currentCreator = null;
      setDraft({ url: '', contentType, selectedProfileUrl: null });
    } catch (error) {
      console.error('Failed to start download:', error);
    }
  }

  async function handleStop() {
    await stopStoreDownload();
  }

  function clearStatus() {
    clearStoreStatus();
  }

  const CONTENT_TYPES = ['all', 'photos', 'videos', 'stories', 'highlights'];
  const DATE_RANGES = [
    { key: '', label: 'nami.any_time' },
    { key: '7d', label: 'nami.last_7' },
    { key: '30d', label: 'nami.last_30' },
    { key: '1y', label: 'nami.last_year' },
  ];
  const ITEM_LIMITS: Array<number | null> = [null, 25, 50, 100];

  let blocked = $derived(missingOutputDir || needsCookiesWarning || platformMismatch);
  let progressLine = $derived(
    [
      stage && (stageTotal ?? 0) > 1
        ? $t('nami.stage_of', { index: stageIndex, total: stageTotal, stage: namiStageLabel(stage, tr) })
        : namiStageLabel(stage, tr),
      filesDownloaded > 0 ? $t(pluralKey('home.saved_count', filesDownloaded), { count: filesDownloaded }) : '',
    ]
      .filter(Boolean)
      .join(', '),
  );

  const avatarOf = (profile: Profile) =>
    profileAvatars[profile.url] || getCachedCreator(profile.platform, profile.username || profile.url)?.avatar;
</script>

<div class="nami-page">
  <div class="field-row">
    <input
      id="nami-url-input"
      type="text"
      aria-label={$t('nami.link_label')}
      bind:this={urlInputEl}
      bind:value={url}
      class:typed={url.trim() !== ''}
      oninput={(e) => handleUrlChange((e.target as HTMLInputElement).value)}
      onkeydown={(e) => {
        if (e.key === 'Enter') startDownload();
      }}
      placeholder={$t('nami.link_placeholder')}
      autocomplete="off"
      spellcheck="false"
    />
    {#if url.trim()}
      <button type="button" class="btn btn-icon btn-lg" onmousedown={(e) => e.preventDefault()} onclick={clearUrl} title={$t('common.clear')} aria-label={$t('common.clear')}>
        <LineIcon name="close" size={20} />
      </button>
    {:else}
      <button type="button" class="paste" onclick={handlePaste}>{$t('home.paste')}</button>
    {/if}
  </div>

  {#if downloading || lastMessage || status}
    <div class="progress-line" role="status">
      <p>
        {#if downloading}<strong>{cancelling ? $t('nami.cancelling') : progressLine || $t('nami.downloading')}</strong>{/if}
        <span>{namiStatusMessage(status || lastMessage, tr)}{#if statusDetail}, {statusDetail}{/if}</span>
      </p>
      {#if downloading}
        <button type="button" class="btn" onclick={handleStop} disabled={cancelling}>{$t('nami.stop_download')}</button>
      {:else}
        <button type="button" class="btn btn-icon" onclick={clearStatus} aria-label={$t('common.close')} title={$t('common.close')} data-kind={statusType}>
          <LineIcon name="close" size={18} />
        </button>
      {/if}
    </div>
  {/if}

  {#if depStatus && !depStatus.ok && !depChecking}
    <div class="notice notice-danger" role="alert">
      <div class="notice-body">{namiStatusMessage(depStatus.message, tr)}</div>
    </div>
  {/if}

  {#if missingOutputDir}
    <div class="notice notice-warning" role="alert">
      <div class="notice-body">{$t('nami.output_missing')}</div>
      <button type="button" class="btn" onclick={() => onSwitchToSettings?.()}>{$t('nami.open_settings')}</button>
    </div>
  {/if}

  {#if platformMismatch && url.trim() && isSupported}
    <div class="notice notice-warning" role="alert">
      <div class="notice-body">{$t('nami.stories_instagram_only')}</div>
    </div>
  {:else if needsCookiesWarning}
    <div class="notice notice-warning" role="alert">
      <div class="notice-body">{$t('nami.cookies_missing')}</div>
      <button type="button" class="btn" onclick={() => onSwitchToSettings?.()}>{$t('nami.open_settings')}</button>
    </div>
  {/if}

  {#if currentCreator}
    <section class="creator" aria-label={currentCreator.name}>
      <header>
        <span class="nami-face large" class:loading={isResolvingMeta}>
          {#if !avatarError && currentCreator.avatar}
            <img src={currentCreator.avatar} alt="" referrerpolicy="no-referrer" onerror={() => (avatarError = true)} />
          {:else}
            <PlatformIcon platform={currentCreator.platform} size={32} />
          {/if}
        </span>
        <div class="who">
          <h2>{currentCreator.name}</h2>
          <p>{currentCreator.meta}</p>
        </div>
        <button type="button" class="btn btn-lg" aria-pressed={isSaved} onclick={toggleSaveProfile}>
          <LineIcon name={isSaved ? 'check' : 'pin'} size={18} />
          {$t(isSaved ? 'nami.profile_saved' : 'nami.save_profile')}
        </button>
      </header>

      <div class="choices">
        <div class="choice">
          <span id="nami-content">{$t('nami.content_type_aria')}</span>
          <div class="segmented" role="group" aria-labelledby="nami-content">
            {#each CONTENT_TYPES as type (type)}
              <button
                type="button"
                class="segmented-btn"
                class:active={contentType === type}
                aria-pressed={contentType === type}
                disabled={downloading || ((type === 'stories' || type === 'highlights') && !isInstagram)}
                onclick={() => {
                  contentType = type;
                  setDraft({ contentType: type });
                }}
              >
                {$t(`nami.content_${type}`)}
              </button>
            {/each}
          </div>
        </div>
        <div class="choice">
          <span id="nami-range">{$t('nami.time_span')}</span>
          <div class="segmented" role="group" aria-labelledby="nami-range">
            {#each DATE_RANGES as range (range.key)}
              <button
                type="button"
                class="segmented-btn"
                class:active={since === range.key}
                aria-pressed={since === range.key}
                disabled={downloading}
                onclick={() => {
                  since = range.key;
                  setDraft({ since: range.key });
                }}
              >
                {$t(range.label)}
              </button>
            {/each}
          </div>
        </div>
        <div class="choice">
          <span id="nami-limit">{$t('nami.how_many')}</span>
          <div class="segmented" role="group" aria-labelledby="nami-limit">
            {#each ITEM_LIMITS as limit (limit)}
              <button
                type="button"
                class="segmented-btn"
                class:active={itemLimit === limit}
                aria-pressed={itemLimit === limit}
                disabled={downloading}
                onclick={() => {
                  itemLimit = limit;
                  setDraft({ limit });
                }}
              >
                {limit ?? $t('nami.content_all')}
              </button>
            {/each}
          </div>
        </div>
      </div>

      <div class="checks">
        <label>
          <input type="checkbox" class="checkbox" bind:checked={resumeCheckpoint} disabled={downloading} onchange={() => setDraft({ resume: resumeCheckpoint })} />
          {$t('nami.resume')}
        </label>
        <label>
          <input type="checkbox" class="checkbox" bind:checked={writeMetadata} disabled={downloading} onchange={() => setDraft({ writeMetadata })} />
          {$t('nami.write_metadata')}
        </label>
        {#if parsed.platform === 'x'}
          <label>
            <input type="checkbox" class="checkbox" bind:checked={skipReplies} disabled={downloading} onchange={() => setDraft({ skipReplies })} />
            {$t('nami.skip_replies')}
          </label>
        {/if}
      </div>

      <button type="button" class="btn btn-xl btn-primary go" onclick={startDownload} disabled={downloading || blocked}>
        {$t('nami.start_download')}
      </button>
    </section>
  {:else if url.trim() && !isSupported}
    <p class="nami-empty">{$t('nami.unsupported')}</p>
  {/if}

  {#if !url.trim()}
    <section>
      <div class="nami-head saved-head">
        <h2>{$t('nami.saved_profiles_aria')}</h2>
        {#if savedProfiles.length > 0}
          <button type="button" class="btn btn-ghost" onclick={() => onSwitchToProfiles?.()}>{$t('nami.manage_profiles')}</button>
        {/if}
      </div>
      {#if savedProfiles.length > 0}
        <ul class="nami-list">
          {#each savedProfiles as profile (profile.url)}
            {@const avatar = avatarOf(profile)}
            <li>
              <span class="nami-face">
                {#if avatar && !failedAvatars[profile.url]}
                  <img src={avatar} alt="" referrerpolicy="no-referrer" onerror={() => { failedAvatars[profile.url] = true; delete profileAvatars[profile.url]; }} />
                {:else}
                  <PlatformIcon platform={profile.platform} size={22} />
                {/if}
              </span>
              <button type="button" class="nami-open" onclick={() => loadProfileDirectly(profile.url)}>
                <strong>{profile.username || profile.url}</strong>
                <span>{profile._platformLabel || profile.platform}</span>
              </button>
              <div class="nami-actions">
                <button type="button" class="btn" onclick={() => triggerDownloadForProfile(profile)}>{$t('nami.download')}</button>
                <button type="button" class="btn btn-icon btn-ghost" title={$t('nami.remove')} aria-label={$t('nami.remove_profile_aria', { name: profile.username || profile.url })} onclick={() => handleDeleteSavedProfile(profile)}>
                  <LineIcon name="close" size={18} />
                </button>
              </div>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="nami-empty">{$t('nami.saved_hint')}</p>
      {/if}
    </section>
  {/if}
</div>

<style>
  .field-row {
    display: flex;
    align-items: flex-end;
    gap: var(--space-3);
    border-bottom: 3px solid var(--text);
  }

  .field-row:focus-within {
    border-bottom-color: var(--accent);
  }

  .field-row input {
    flex: 1;
    min-width: 0;
    height: 80px;
    padding: 0;
    border: none;
    background: none;
    color: var(--text);
    font-family: var(--font-display);
    font-size: var(--text-poster-sm);
    font-weight: 750;
    letter-spacing: -0.04em;
    text-overflow: ellipsis;
    caret-color: var(--cta);
    outline: none;
  }

  .field-row input.typed {
    font-family: var(--font-mono);
    font-size: var(--text-xl);
    font-weight: 500;
    letter-spacing: 0;
  }

  .field-row input::placeholder {
    color: var(--text);
    opacity: 1;
  }

  .field-row input:focus::placeholder {
    color: var(--text-dim);
  }

  .field-row .btn {
    align-self: center;
  }

  .paste {
    flex-shrink: 0;
    height: 64px;
    padding: 0 var(--space-6);
    border: none;
    border-radius: 0;
    background: var(--cta);
    color: var(--on-cta);
    font-family: var(--font-display);
    font-size: var(--text-xl);
    font-weight: 700;
    letter-spacing: var(--track-tight);
    cursor: pointer;
  }

  .paste:hover {
    background: var(--cta-hover);
  }

  .paste:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 3px;
  }

  .progress-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
  }

  .progress-line p {
    display: grid;
    min-width: 0;
    margin: 0;
  }

  .progress-line strong {
    font-family: var(--font-display);
    font-size: var(--text-xl);
    letter-spacing: var(--track-tight);
  }

  .progress-line span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--text-muted);
  }

  .creator {
    display: grid;
    gap: var(--space-5);
    padding-block-start: var(--space-3);
  }

  .creator header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4);
  }

  .nami-face.large {
    width: 72px;
    height: 72px;
  }

  .nami-face.loading {
    opacity: 0.6;
  }

  .who {
    flex: 1 1 200px;
    min-width: 0;
  }

  .who h2 {
    font-size: var(--text-3xl);
    line-height: var(--leading-3xl);
    overflow-wrap: anywhere;
  }

  .who p {
    margin: 0;
    color: var(--text-muted);
  }

  .choice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-1) var(--space-4);
    padding-block: var(--space-2);
    border-top: var(--hairline) solid var(--separator);
  }

  .choice > span {
    font-weight: 550;
  }

  .choice .segmented {
    flex-wrap: wrap;
  }

  .checks {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-5);
  }

  .checks label {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 28px;
    cursor: pointer;
  }

  .go {
    justify-self: start;
    min-width: 220px;
  }

  .saved-head {
    padding-block: var(--space-4) var(--space-2);
  }

  @media (max-width: 560px) {
    .field-row input {
      font-size: var(--text-3xl);
    }

    .field-row input.typed {
      font-size: var(--text-md);
    }

    .paste {
      padding: 0 var(--space-4);
    }

    .go {
      width: 100%;
    }
  }
</style>
