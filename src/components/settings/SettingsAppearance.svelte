<script lang="ts">
  import { t } from "$lib/i18n";
  import { showToast } from "$lib/stores/toast-store.svelte";
  import RichPresencePanel from "./RichPresencePanel.svelte";
  import SettingsDrillBack from "./SettingsDrillBack.svelte";
  import ThemeGallery from "./ThemeGallery.svelte";
  import SettingsDrillItem from "./SettingsDrillItem.svelte";
  import {
    getSettings,
    updateSettings,
    changeTheme,
    changeLanguage,
  } from "./settings-helpers";

  let { searchActive = false }: { searchActive?: boolean } = $props();

  let settings = $derived(getSettings());
  let rpcDrillOpen = $state(false);

  $effect(() => {
    if (searchActive) rpcDrillOpen = false;
  });
</script>

{#if settings}
  <section class="section">
    <h5 class="section-title">{$t('settings.appearance.theme')}</h5>
    <p class="settings-section-hint">{$t('settings.appearance.theme_hint')}</p>
    <div data-search-keywords="theme dark light tema oscuro claro escuro 主题 テーマ" class="setting-row theme-row">
      <ThemeGallery value={settings.appearance.theme} onSelect={changeTheme} />
    </div>
  </section>

  <section class="section">
    <h5 class="section-title">{$t('settings.general.title')}</h5>
    <div class="card">
      <div class="setting-row" data-search-keywords="language 语言 語言 idioma langue lingua sprache">
        <div class="setting-col">
          <span class="setting-label">{$t('settings.appearance.language')}</span>
        </div>
        <select class="select" value={settings.appearance.language} onchange={changeLanguage} aria-label={$t('settings.appearance.language') as string}>
          <option value="en">{$t('settings.appearance.lang_en')}</option>
          <option value="ru">{$t('settings.appearance.lang_ru')}</option>
          <option value="pt">{$t('settings.appearance.lang_pt')}</option>
          <option value="zh">{$t('settings.appearance.lang_zh')}</option>
          <option value="zh-TW">{$t('settings.appearance.lang_zh_tw')}</option>
          <option value="ja">{$t('settings.appearance.lang_ja')}</option>
          <option value="it">{$t('settings.appearance.lang_it')}</option>
          <option value="fr">{$t('settings.appearance.lang_fr')}</option>
          <option value="es">{$t('settings.appearance.lang_es')}</option>
          <option value="el">{$t('settings.appearance.lang_el')}</option>
          <option value="fa">{$t('settings.appearance.lang_fa')}</option>
          <option value="lo">{$t('settings.appearance.lang_lo')}</option>
        </select>
      </div>
      <div class="divider"></div>
      <div class="setting-row">
        <div class="setting-col">
          <span class="setting-label">{$t('settings.general.start_with_system')}</span>
          <span class="setting-path">{$t('settings.general.start_with_system_desc')}</span>
        </div>
        <button
          class="toggle"
          class:on={settings.start_with_system}
          onclick={() => updateSettings({ start_with_system: !settings.start_with_system })}
          role="switch"
          aria-checked={settings.start_with_system}
          aria-label={$t('settings.general.start_with_system') as string}
        >
          <span class="toggle-knob"></span>
        </button>
      </div>
      <div class="divider"></div>
      <div class="setting-row">
        <div class="setting-col">
          <span class="setting-label">{$t('settings.general.start_minimized')}</span>
          <span class="setting-path">{$t('settings.general.start_minimized_desc')}</span>
        </div>
        <button
          class="toggle"
          class:on={settings.start_minimized}
          onclick={() => updateSettings({ start_minimized: !settings.start_minimized })}
          role="switch"
          aria-checked={settings.start_minimized}
          aria-label={$t('settings.general.start_minimized') as string}
        >
          <span class="toggle-knob"></span>
        </button>
      </div>
    </div>
  </section>

  <section class="section">
    <h5 class="section-title">{$t('settings.appearance.accessibility_title')}</h5>
    <div class="card">
      <div class="setting-row">
        <div class="setting-col">
          <span class="setting-label">{$t('settings.appearance.reduce_motion')}</span>
          <span class="setting-path">{$t('settings.appearance.reduce_motion_desc')}</span>
        </div>
        <button
          class="toggle"
          class:on={settings.accessibility?.reduce_motion}
          onclick={() => updateSettings({ accessibility: { reduce_motion: !settings.accessibility?.reduce_motion } })}
          role="switch"
          aria-checked={settings.accessibility?.reduce_motion ?? false}
          aria-label={$t('settings.appearance.reduce_motion') as string}
        >
          <span class="toggle-knob"></span>
        </button>
      </div>
      <div class="divider"></div>
      <div class="setting-row">
        <div class="setting-col">
          <span class="setting-label">{$t('settings.appearance.reduce_transparency')}</span>
          <span class="setting-path">{$t('settings.appearance.reduce_transparency_desc')}</span>
        </div>
        <button
          class="toggle"
          class:on={settings.accessibility?.reduce_transparency}
          onclick={() => updateSettings({ accessibility: { reduce_transparency: !settings.accessibility?.reduce_transparency } })}
          role="switch"
          aria-checked={settings.accessibility?.reduce_transparency ?? false}
          aria-label={$t('settings.appearance.reduce_transparency') as string}
        >
          <span class="toggle-knob"></span>
        </button>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="card">
      <div class="setting-row">
        <div class="setting-col">
          <span class="setting-label">{$t('settings.general.reset_hints')}</span>
          <span class="setting-path">{$t('settings.general.reset_hints_desc')}</span>
        </div>
        <button
          class="button"
          onclick={() => {
            const keys = Object.keys(localStorage).filter((k) => k.startsWith('hint_dismissed_'));
            for (const k of keys) localStorage.removeItem(k);
            showToast('info', $t('settings.general.hints_restored') as string);
          }}
        >{$t('settings.general.restore')}</button>
      </div>
    </div>
  </section>

  {#if searchActive || rpcDrillOpen}
    {#if rpcDrillOpen && !searchActive}
      <SettingsDrillBack
        title={$t('settings.rpc.title')}
        hint={$t('settings.rpc.desc')}
        onBack={() => { rpcDrillOpen = false; }}
      />
    {/if}
    <RichPresencePanel />
  {:else}
    <nav class="settings-drill-list">
      <SettingsDrillItem
        title={$t('settings.rpc.title')}
        hint={$t('settings.rpc.desc')}
        onclick={() => { rpcDrillOpen = true; }}
      />
    </nav>
  {/if}
{/if}

<style>
  .theme-row {
    display: block;
    padding: 0;
  }
</style>
