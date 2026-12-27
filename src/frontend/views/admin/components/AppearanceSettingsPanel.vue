<template>
  <div id="tab-appearance" class="tab-content" :class="{ active: activeTab === 'appearance' }">
    <div class="settings-grid">
      <!-- 1. 站点外观与前台展示 (Site Identity & Homepage Visibility) -->
      <div class="settings-section full-width">
        <div class="section-title">
          <AppIcon name="globe" :size="16" />
          <span>{{ trans.siteAppearance }}</span>
        </div>

        <template v-if="currentOrigin === selectedApiBase">
          <div class="form-row">
            <div class="form-group flex-1">
              <label class="form-label">{{ trans.siteTitle }}</label>
              <input type="text" v-model="settings.site_title" class="form-input" :placeholder="'Serverless Monitor'">
            </div>
          </div>

          <div class="form-row">
            <div class="form-group flex-1">
              <label class="form-label">
                {{ trans.bgImage }}
                <HelpTooltip :text="trans.remoteImageTip" />
              </label>
              <div class="flex" style="gap:8px;">
                <input type="text" v-model="settings.custom_bg" class="form-input flex-1" placeholder="https://...">
                <div class="upload-btn-wrapper">
                  <button class="btn btn-margin-0" type="button" style="display: inline-flex; align-items: center; gap: 4px;">
                    <AppIcon name="upload" :size="14" /> {{ trans.upload }}
                  </button>
                  <input type="file" accept="image/*" @change="$emit('upload-bg', $event)">
                </div>
              </div>
              <img v-if="settings.custom_bg" :src="settings.custom_bg" class="bg-preview">
            </div>

            <div class="form-group flex-1">
              <label class="form-label">
                {{ trans.mobileBgImage }}
                <HelpTooltip :text="trans.remoteImageTip" />
              </label>
              <div class="flex" style="gap:8px;">
                <input type="text" v-model="settings.custom_bg_mobile" class="form-input flex-1" placeholder="https://...">
                <div class="upload-btn-wrapper">
                  <button class="btn btn-margin-0" type="button" style="display: inline-flex; align-items: center; gap: 4px;">
                    <AppIcon name="upload" :size="14" /> {{ trans.upload }}
                  </button>
                  <input type="file" accept="image/*" @change="$emit('upload-bg-mobile', $event)">
                </div>
              </div>
              <img v-if="settings.custom_bg_mobile" :src="settings.custom_bg_mobile" class="bg-preview">
            </div>

            <div class="form-group flex-1">
              <label class="form-label">
                {{ trans.favicon }}
                <HelpTooltip :text="trans.remoteImageTip" />
              </label>
              <div class="flex" style="gap:8px;">
                <input type="text" v-model="settings.favicon" class="form-input flex-1" placeholder="https://...">
                <div class="upload-btn-wrapper">
                  <button class="btn btn-margin-0" type="button" style="display: inline-flex; align-items: center; gap: 4px;">
                    <AppIcon name="upload" :size="14" /> {{ trans.upload }}
                  </button>
                  <input type="file" accept="image/*,.ico" @change="$emit('upload-favicon', $event)">
                </div>
              </div>
              <img v-if="settings.favicon" :src="settings.favicon" class="bg-preview">
            </div>
          </div>
        </template>

        <div class="appearance-visibility-row">
          <div class="checkbox-item no-margin">
            <input type="checkbox" id="cfg_show_price" v-model="settings.show_price">
            <label for="cfg_show_price">{{ trans.showPrice }}</label>
          </div>

          <div class="checkbox-item no-margin">
            <input type="checkbox" id="cfg_show_expire" v-model="settings.show_expire">
            <label for="cfg_show_expire">{{ trans.showExpire }}</label>
          </div>

          <div class="checkbox-item no-margin">
            <input type="checkbox" id="cfg_show_tf" v-model="settings.show_tf">
            <label for="cfg_show_tf">{{ trans.showTf }}</label>
          </div>
        </div>

        <details v-if="currentOrigin === selectedApiBase" ref="appearanceAdvanced" class="settings-advanced">
          <summary>{{ trans.advancedAppearance }}</summary>
          <div class="form-row">
            <div class="form-group flex-1">
              <label class="form-label">
                {{ trans.cspStatic }}
                <HelpTooltip :text="trans.cspStaticTip" />
              </label>
              <input type="text" v-model="settings.csp_static" class="form-input" placeholder="https://unpkg.com,https://cdn.jsdelivr.net" @blur="validateCspField('csp_static')">
              <p v-if="cspErrors.csp_static" class="text-danger text-sm">{{ cspErrors.csp_static }}</p>
            </div>

            <div class="form-group flex-1">
              <label class="form-label">
                {{ trans.cspApi }}
                <HelpTooltip :text="trans.cspApiTip" />
              </label>
              <input type="text" v-model="settings.csp_api" class="form-input" placeholder="https://api.example.com" @blur="validateCspField('csp_api')">
              <p v-if="cspErrors.csp_api" class="text-danger text-sm">{{ cspErrors.csp_api }}</p>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group flex-1">
              <label class="form-label">
                {{ trans.customHead }}
                <HelpTooltip :text="trans.cspWarning" />
              </label>
              <textarea v-model="settings.custom_head" class="form-textarea" rows="3" placeholder="<link rel='stylesheet' href='...'">
              </textarea>
            </div>

            <div class="form-group flex-1">
              <label class="form-label">{{ trans.customScript }}</label>
              <textarea v-model="settings.custom_script" class="form-textarea" rows="3" placeholder="console.log('Hello');">
              </textarea>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group flex-1">
              <label class="form-label">
                {{ trans.themeOptions }}
                <HelpTooltip :text="trans.themeOptionsTip" />
              </label>
              <textarea v-model="settings.theme_options" class="form-textarea" rows="3" placeholder='{"mikus":1}'></textarea>
            </div>
          </div>
        </details>
      </div>

      <!-- 2. 主题商店 (Theme Store — 即时生效，独立平铺，完全保留第三方主题应用流程) -->
      <div class="settings-section full-width">
        <div class="section-title section-title-between">
          <span class="section-title-left">
            <AppIcon name="sparkles" :size="16" />
            <span>{{ trans.themeStore }}</span>
          </span>
          <span class="section-immediate-badge">{{ trans.themeActionsImmediate }}</span>
        </div>

        <ThemeStorePanel
          v-if="themeStoreLoaded"
          :key="selectedApiIndex"
          :trans="trans"
          :selected-api-index="selectedApiIndex"
          :current-theme-url="settings.theme_url"
          :settings="settings"
          @theme-applied="$emit('theme-applied', $event)"
          @theme-options-applied="$emit('theme-options-applied', $event)"
          @alert-message="$emit('alert-message', $event)"
        />
      </div>
    </div>

    <div class="settings-save-bar">
      <button type="button" @click="$emit('save-settings')" class="btn btn-primary btn-lg" :disabled="saving" style="display: inline-flex; align-items: center; gap: 8px;">
        <AppIcon :name="saving ? 'spinner' : 'save'" :size="16" />
        <span>{{ saving ? trans.saving : trans.saveConfig }}</span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, watch } from 'vue'
import AppIcon from '../../../components/AppIcon.vue'
import HelpTooltip from '../../../components/HelpTooltip.vue'
import ThemeStorePanel from './ThemeStorePanel.vue'

const props = defineProps({
  trans: { type: Object, required: true },
  settings: { type: Object, required: true },
  activeTab: { type: String, default: 'appearance' },
  selectedApiBase: { type: String, default: '' },
  currentOrigin: { type: String, default: '' },
  saving: { type: Boolean, default: false },
  selectedApiIndex: { type: Number, default: 0 }
})

defineEmits([
  'save-settings',
  'upload-bg',
  'upload-bg-mobile',
  'upload-favicon',
  'theme-applied',
  'theme-options-applied',
  'alert-message'
])

const appearanceAdvanced = ref(null)
const themeStoreLoaded = ref(false)

watch(
  () => props.activeTab,
  (tab) => {
    if (tab === 'appearance') {
      themeStoreLoaded.value = true
    }
  },
  { immediate: true }
)

const cspErrors = reactive({
  csp_static: '',
  csp_api: ''
})

const revealAppearanceAdvanced = () => {
  if (appearanceAdvanced.value) appearanceAdvanced.value.open = true
}

const isValidCspOrigin = (value) => {
  const raw = String(value || '').trim()
  if (!raw || /[\s;"']/.test(raw)) return false
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:') return false
    if (url.username || url.password || url.search || url.hash) return false
    if (url.pathname && url.pathname !== '/') return false
    return true
  } catch (_) {
    return false
  }
}

const validateCspField = (field) => {
  const value = props.settings[field] || ''
  if (!value) {
    cspErrors[field] = ''
    return true
  }
  const domains = value.split(',').map(s => s.trim()).filter(Boolean)
  for (const domain of domains) {
    if (!isValidCspOrigin(domain)) {
      revealAppearanceAdvanced()
      cspErrors[field] = props.trans.cspInvalidDomain || 'Each domain must start with https://'
      return false
    }
  }
  cspErrors[field] = ''
  return true
}

defineExpose({ revealAppearanceAdvanced, validateCspField, cspErrors })
</script>
