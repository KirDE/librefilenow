<script lang="ts">
  import { open } from '@tauri-apps/plugin-dialog';
  import {
    getOutputDir,
    getCookiesFile,
    getBrowserCookies,
    loadSettings,
    saveSettings,
  } from '$lib/stores/nami_settings_store.svelte';
  import { detectBrowsers, extractBrowserCookies, type DetectedBrowser } from '$lib/api/nami';
  import { showToast } from '$lib/stores/toast-store.svelte';
  import { onMount } from 'svelte';
  import { t } from '$lib/i18n';

  let outputDir = $state('');
  let cookiesFile = $state('');
  let browserCookies = $state('auto');
  let detectedBrowsers = $state<DetectedBrowser[]>([]);
  let saving = $state(false);
  let testingBridge = $state(false);

  let isDirty = $derived(
    outputDir.trim() !== getOutputDir().trim() ||
    cookiesFile.trim() !== getCookiesFile().trim() ||
    browserCookies.trim() !== getBrowserCookies().trim()
  );

  onMount(async () => {
    await loadSettings();
    outputDir = getOutputDir();
    cookiesFile = getCookiesFile();
    browserCookies = getBrowserCookies();

    try {
      detectedBrowsers = await detectBrowsers();
    } catch (err) {
      console.warn('Failed to detect browsers:', err);
    }
  });

  async function browseOutputDir() {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: 'Select Nami Output Directory',
      });
      if (selected && typeof selected === 'string') {
        outputDir = selected;
      }
    } catch (err) {
      console.error('Failed to open directory dialog:', err);
    }
  }

  async function browseCookiesFile() {
    try {
      const selected = await open({
        directory: false,
        multiple: false,
        title: 'Select Netscape Cookies File',
        filters: [
          { name: 'Netscape Cookies (*.txt, *.cookies)', extensions: ['txt', 'cookies'] },
          { name: 'All Files (*.*)', extensions: ['*'] },
        ],
      });
      if (selected && typeof selected === 'string') {
        cookiesFile = selected;
      }
    } catch (err) {
      console.error('Failed to open file dialog:', err);
    }
  }

  function clearCookies() {
    cookiesFile = '';
  }

  async function handleTestBridge() {
    testingBridge = true;
    try {
      const result = await extractBrowserCookies(browserCookies, 'instagram');
      showToast('success', result || 'Browser bridge connected successfully');
    } catch (err: unknown) {
      const msg = typeof err === 'string' ? err : err instanceof Error ? err.message : 'Bridge test failed';
      showToast('error', msg);
    } finally {
      testingBridge = false;
    }
  }

  async function handleSave() {
    saving = true;
    try {
      await saveSettings(outputDir, cookiesFile, browserCookies);
      outputDir = getOutputDir();
      cookiesFile = getCookiesFile();
      browserCookies = getBrowserCookies();
      showToast('success', 'Nami settings saved successfully');
    } catch (error) {
      console.error('Failed to save settings:', error);
      showToast('error', 'Failed to save settings');
    } finally {
      saving = false;
    }
  }
</script>

<div class="nami-page">
  <h1>{$t('nami.tab_settings')}</h1>
  <div class="group">
    <div class="group-row">
      <div class="group-row-content">
        <div class="group-row-title">{$t('nami.output_dir_aria')}</div>
        <div class="group-row-sub" class:path={outputDir}>{outputDir || $t('nami.output_missing')}</div>
      </div>
      <div class="group-row-trailing">
        <button type="button" class="btn" onclick={browseOutputDir}>{$t('nami.choose')}</button>
      </div>
    </div>

    <div class="group-row">
      <div class="group-row-content">
        <div class="group-row-title">{$t('nami.browser_cookies_label')}</div>
        <div class="group-row-sub">{$t('nami.cookies_bridge_hint')}</div>
      </div>
      <div class="group-row-trailing">
        <select class="input" bind:value={browserCookies} aria-label={$t('nami.browser_cookies_aria')}>
          <option value="auto">{$t('nami.browser_cookies_auto')}</option>
          {#each detectedBrowsers as browser (browser.id)}
            <option value={browser.id}>{browser.name}</option>
          {/each}
          <option value="none">{$t('nami.browser_cookies_disabled')}</option>
        </select>
        <button type="button" class="btn" onclick={handleTestBridge} disabled={testingBridge || browserCookies === 'none'}>
          {$t(testingBridge ? 'nami.testing_cookies' : 'nami.test_extract_cookies')}
        </button>
      </div>
    </div>

    <div class="group-row">
      <div class="group-row-content">
        <div class="group-row-title">{$t('nami.browser_cookies_manual')}</div>
        <div class="group-row-sub" class:path={cookiesFile}>{cookiesFile || $t('nami.cookies_hint')}</div>
      </div>
      <div class="group-row-trailing">
        {#if cookiesFile}
          <button type="button" class="btn btn-ghost" onclick={clearCookies}>{$t('nami.clear_cookies_file')}</button>
        {/if}
        <button type="button" class="btn" onclick={browseCookiesFile}>{$t('nami.choose')}</button>
      </div>
    </div>
  </div>

  <button type="button" class="btn btn-lg btn-primary save" onclick={handleSave} disabled={saving || !isDirty}>
    {$t(saving ? 'nami.saving' : 'nami.save_settings')}
  </button>
</div>

<style>
  h1 {
    margin: 0;
    font-size: var(--text-poster-sm);
    line-height: 0.98;
    font-weight: 750;
    letter-spacing: -0.04em;
  }

  .path {
    font-family: var(--font-mono);
    overflow-wrap: anywhere;
  }

  .group-row {
    flex-wrap: wrap;
  }

  .group-row-content {
    flex: 1 1 260px;
  }

  .group-row-trailing {
    flex-wrap: wrap;
  }

  .save {
    justify-self: start;
  }
</style>
