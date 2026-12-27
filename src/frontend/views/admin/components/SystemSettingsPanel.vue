<template>
  <div id="tab-system" class="tab-content" :class="{ active: activeTab === 'system' }">
    <div class="settings-grid">
      <!-- 1. 访问与安全防护 (Security & Access Control) -->
      <div class="settings-section">
        <div class="section-title">
          <AppIcon name="shield" :size="16" />
          <span>{{ trans.securitySettings }}</span>
        </div>

        <div class="checkbox-item mb-3">
          <input type="checkbox" id="cfg_is_public" v-model="settings.is_public">
          <label for="cfg_is_public">{{ trans.publicAccess }}</label>
        </div>

        <div class="form-group">
          <label class="form-label" for="turnstile-scope">{{ trans.turnstileScope }}</label>
          <select id="turnstile-scope" v-model="turnstileScope" class="form-select">
            <option value="off">{{ trans.disabled }}</option>
            <option value="login">{{ trans.turnstileScopeLogin }}</option>
            <option value="site">{{ trans.turnstileScopeSite }}</option>
          </select>
        </div>

        <div v-if="turnstileScope !== 'off'" class="form-row">
          <div class="form-group flex-1">
            <label class="form-label">
              {{ trans.turnstileSiteKey }}
              <HelpTooltip :text="trans.turnstileTip" />
            </label>
            <input type="text" name="turnstile_site_key" autocomplete="off" v-model="settings.turnstile_site_key" class="form-input" :placeholder="trans.turnstileSiteKeyPlaceholder">
          </div>

          <div class="form-group flex-1">
            <label class="form-label">{{ trans.turnstileSecretKey }}</label>
            <div class="password-input-wrapper">
              <input type="text" name="turnstile_secret_key" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other" v-model="settings.turnstile_secret_key" :class="['form-input', { 'secret-input-masked': !passwordVisible.turnstileSecret }]" :placeholder="trans.turnstileSecretKeyPlaceholder">
              <button type="button" class="password-toggle" @click="$emit('toggle-password', 'turnstileSecret')">
                <AppIcon :name="passwordVisible.turnstileSecret ? 'eye-off' : 'eye'" :size="15" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 2. 管理员账户与会话密钥 (Admin Account & Session Key) -->
      <div class="settings-section">
        <div class="section-title">
          <AppIcon name="user" :size="16" />
          <span>{{ trans.adminLoginSettings }}</span>
        </div>

        <div class="form-group">
          <label class="form-label">{{ trans.username }}</label>
          <input
            type="text"
            name="settings_admin_user"
            autocomplete="off"
            data-lpignore="true"
            data-1p-ignore="true"
            data-bwignore="true"
            data-form-type="other"
            v-model="settings.username"
            class="form-input"
            :placeholder="trans.usernamePlaceholder"
          >
        </div>

        <div class="inline-help-action mb-3">
          <button type="button" class="btn btn-sm" @click="$emit('toggle-admin-password-change')">
            {{ changeAdminPassword ? trans.cancelPasswordChange : trans.changePassword }}
          </button>
          <HelpTooltip :text="trans.apiSecretTip" />
        </div>

        <div v-if="changeAdminPassword" class="form-row">
          <div class="form-group flex-1">
            <label class="form-label">{{ trans.password }}</label>
            <div class="password-input-wrapper">
              <input
                :type="passwordVisible.password ? 'text' : 'password'"
                name="settings_admin_passphrase"
                autocomplete="off"
                data-lpignore="true"
                data-1p-ignore="true"
                data-bwignore="true"
                data-form-type="other"
                v-model="settings.password"
                class="form-input"
                :placeholder="settings.password_configured ? '••••••••' : ''"
              >
              <button type="button" class="password-toggle" @click="$emit('toggle-password', 'password')">
                <AppIcon :name="passwordVisible.password ? 'eye-off' : 'eye'" :size="15" />
              </button>
            </div>
          </div>

          <div class="form-group flex-1">
            <label class="form-label">{{ trans.confirmPassword }}</label>
            <div class="password-input-wrapper">
              <input
                :type="passwordVisible.confirmPassword ? 'text' : 'password'"
                name="settings_admin_passphrase_confirm"
                autocomplete="off"
                data-lpignore="true"
                data-1p-ignore="true"
                data-bwignore="true"
                data-form-type="other"
                v-model="settings.confirm_password"
                class="form-input"
                :placeholder="settings.password_configured ? '••••••••' : ''"
              >
              <button type="button" class="password-toggle" @click="$emit('toggle-password', 'confirmPassword')">
                <AppIcon :name="passwordVisible.confirmPassword ? 'eye-off' : 'eye'" :size="15" />
              </button>
            </div>
          </div>
        </div>

        <div class="system-key-divider">
          <div class="section-subtitle mb-2" style="display: inline-flex; align-items: center; gap: 6px;">
            <AppIcon name="key" :size="14" />
            <span>{{ trans.loginKeyMaintenance }}</span>
          </div>
          <p class="text-muted text-sm">{{ trans.loginKeyMaintenanceHint }}</p>
          <button type="button" class="btn btn-sm" :disabled="dbLoading" @click="$emit('open-db-modal', 'rotateKey')">
            {{ trans.rotateLoginKey }}
          </button>
        </div>
      </div>

      <!-- 3. 实时传输与历史策略 (Realtime Transport & History Sampling) -->
      <div class="settings-section full-width">
        <div class="section-title">
          <AppIcon name="radio" :size="16" />
          <span>{{ trans.realtimeAndHistory }}</span>
        </div>

        <div class="form-row">
          <div class="form-group flex-1 checkbox-item">
            <input type="checkbox" id="cfg_wss_report_enabled" v-model="settings.wss_report_enabled">
            <label for="cfg_wss_report_enabled"><b>{{ trans.wssReportEnabled }}</b></label>
            <HelpTooltip :text="trans.wssReportTip" />
          </div>
        </div>

        <div class="form-row">
          <div class="form-group flex-1">
            <label class="form-label">
              {{ trans.frontendWsTimeoutMinutes }}
              <HelpTooltip :text="trans.frontendWsTimeoutMinutesTip" />
            </label>
            <input
              v-model.number="settings.frontend_ws_timeout_minutes"
              type="number"
              min="0"
              :max="FRONTEND_WS_TIMEOUT_MINUTES_MAX"
              step="1"
              class="form-input"
            >
          </div>

          <div class="form-group flex-1">
            <label class="form-label" for="history-points">
              {{ trans.longHistoryPoints }}
              <HelpTooltip :text="trans.longHistoryPointsTip" />
            </label>
            <select id="history-points" v-model="settings.long_history_points" class="form-select">
              <option v-for="option in longHistoryPointOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
            </select>
            <p class="text-muted text-sm mt-1 mb-0">{{ trans.historyAutoRecommended }}</p>
          </div>
        </div>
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
import { computed } from 'vue'
import AppIcon from '../../../components/AppIcon.vue'
import HelpTooltip from '../../../components/HelpTooltip.vue'
import { FRONTEND_WS_TIMEOUT_MINUTES_MAX, HISTORY } from '../../../utils/constants.js'

const props = defineProps({
  trans: { type: Object, required: true },
  settings: { type: Object, required: true },
  passwordVisible: { type: Object, required: true },
  activeTab: { type: String, default: 'system' },
  saving: { type: Boolean, default: false },
  changeAdminPassword: { type: Boolean, default: false },
  dbLoading: { type: Boolean, default: false }
})

defineEmits([
  'toggle-password',
  'toggle-admin-password-change',
  'save-settings',
  'open-db-modal'
])

const turnstileScope = computed({
  get: () => props.settings.turnstile_enabled ? 'site' : props.settings.turnstile_login_enabled ? 'login' : 'off',
  set: (value) => {
    props.settings.turnstile_enabled = value === 'site'
    props.settings.turnstile_login_enabled = value === 'login'
  }
})

const longHistoryPointOptions = computed(() => (
  HISTORY.LONG_RANGE_POINT_OPTIONS.map(points => ({
    value: String(points),
    label: points === 'auto'
      ? props.trans.historySamplingAuto
      : props.trans.historyPointCount
        ? props.trans.historyPointCount.replace('{points}', points)
        : `${points} points`
  }))
))
</script>
