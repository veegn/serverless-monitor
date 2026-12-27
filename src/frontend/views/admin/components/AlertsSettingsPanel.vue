<template>
  <div id="tab-alerts" class="tab-content" :class="{ active: activeTab === 'alerts' }">
    <div class="settings-grid">
      <!-- 1. 常规告警策略 (Alert Policies) -->
      <div class="settings-section full-width">
        <div class="section-title">
          <AppIcon name="alert-triangle" :size="16" />
          <span>{{ trans.alertPolicies }}</span>
        </div>

        <div class="form-row">
          <div class="form-group flex-1">
            <label class="form-label">{{ trans.offlineAlert }}</label>
            <select v-model="settings.tg_notify" class="form-select">
              <option v-for="option in offlineNotifyOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
            </select>
          </div>

          <div class="form-group flex-1">
            <label class="form-label">{{ trans.expireReminder }}</label>
            <select v-model="selectedExpireReminder" class="form-select">
              <option v-for="option in expireReminderOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
              <option :value="CUSTOM_EXPIRE_REMINDER_VALUE">{{ trans.custom || 'Custom' }}</option>
            </select>
            <input
              v-if="showCustomExpireReminder"
              type="number"
              v-model.number="settings.expire_reminder"
              @focus="markCustomExpireReminder"
              class="form-input mt-2"
              min="1"
              :max="EXPIRE_REMINDER_DAYS_MAX"
              step="1"
              :placeholder="trans.expireReminderCustomPlaceholder || 'Days before expiration'"
            >
          </div>

          <div class="form-group flex-1">
            <label class="form-label">
              {{ trans.expireNotificationTime || 'Expiration Notification Time' }}
              <HelpTooltip :text="trans.expireNotificationTimeTip || 'Check expiration and send reminders daily at this hour in the notification timezone. Use 0-23.'" />
            </label>
            <select v-model="settings.expire_notification_time" class="form-select">
              <option v-for="hour in expireNotificationHourOptions" :key="hour" :value="hour">{{ hour }}</option>
            </select>
          </div>

          <div class="form-group flex-1">
            <label class="form-label">
              {{ trans.trafficAlertThreshold }} (%)
              <HelpTooltip :text="trans.trafficAlertThresholdTip" />
            </label>
            <input type="number" v-model.number="settings.traffic_alert_threshold" class="form-input" min="0" max="100" step="1" placeholder="0">
          </div>
        </div>
      </div>

      <!-- 2. 通知渠道与模板 (Notification Channels & Templates) -->
      <div class="settings-section full-width">
        <div class="section-title">
          <AppIcon name="bell" :size="16" />
          <span>{{ trans.notificationChannels }}</span>
        </div>

        <div class="form-row">
          <div class="form-group flex-1">
            <label class="form-label">{{ trans.notificationChannel || 'Notification Channel' }}</label>
            <select v-model="notificationChannel" class="form-select">
              <option value="builtin">{{ trans.builtinNotification || 'Built-in' }}</option>
              <option value="smtp">{{ trans.smtpNotification || 'SMTP Email' }}</option>
              <option value="webhook">{{ trans.customWebhook || 'Custom Webhook' }}</option>
            </select>
          </div>

          <div class="form-group flex-1">
            <label class="form-label">
              {{ trans.notificationTimezone || 'Notification Timezone' }}
              <HelpTooltip :text="trans.notificationTimezoneTip || 'Used only for notification output times and expiration reminder schedule.'" />
            </label>
            <select v-model="selectedNotificationTimezone" class="form-select">
              <option v-for="timezone in commonNotificationTimezones" :key="timezone" :value="timezone">{{ timezone }}</option>
              <option :value="CUSTOM_NOTIFICATION_TIMEZONE_VALUE">{{ trans.custom || 'Custom' }}</option>
            </select>
            <input
              v-if="showCustomNotificationTimezone"
              type="text"
              v-model.trim="settings.notification_timezone"
              class="form-input mt-2"
              placeholder="Asia/Shanghai"
            >
          </div>

          <div class="form-group flex-1">
            <label class="form-label">
              {{ trans.notificationLanguage }}
              <HelpTooltip :text="trans.notificationLanguageTip" />
            </label>
            <select v-model="settings.notification_language" class="form-select">
              <option value="zh">{{ trans.languageChinese }}</option>
              <option value="en">{{ trans.languageEnglish }}</option>
              <option value="es">{{ trans.languageSpanish }}</option>
            </select>
          </div>
        </div>

        <div v-if="notificationChannel === 'builtin'" class="form-row">
          <div class="form-group flex-1">
            <label class="form-label">{{ trans.telegramToken }}</label>
            <div class="password-input-wrapper">
              <input type="text" name="tg_bot_token" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other" v-model="settings.tg_bot_token" :class="['form-input', { 'secret-input-masked': !passwordVisible.tgBotToken }]" placeholder="Bot Token or Webhook URL">
              <button type="button" class="password-toggle" @click="$emit('toggle-password', 'tgBotToken')">
                <AppIcon :name="passwordVisible.tgBotToken ? 'eye-off' : 'eye'" :size="15" />
              </button>
            </div>
          </div>

          <div class="form-group flex-1">
            <label class="form-label">{{ trans.chatId }}</label>
            <div class="password-input-wrapper">
              <input type="text" name="tg_chat_id" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other" v-model="settings.tg_chat_id" :class="['form-input', { 'secret-input-masked': !passwordVisible.tgChatId }]" placeholder="Optional Chat ID">
              <button type="button" class="password-toggle" @click="$emit('toggle-password', 'tgChatId')">
                <AppIcon :name="passwordVisible.tgChatId ? 'eye-off' : 'eye'" :size="15" />
              </button>
            </div>
          </div>
        </div>

        <div v-else-if="notificationChannel === 'smtp'" class="resource-alert-rule">
          <div class="resource-alert-rule-title">
            <span>{{ trans.smtpNotification || 'SMTP Email' }}</span>
            <HelpTooltip :text="trans.smtpTip || 'Sends plain-text email via cloudflare:sockets (25 port is blocked by Cloudflare Workers). QQ / 163 require an SMTP authorization code, not the login password.'" />
          </div>

          <div class="form-row">
            <div class="form-group flex-1">
              <label class="form-label">{{ trans.smtpHost || 'SMTP Host' }}</label>
              <input type="text" name="smtp_host" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other" v-model.trim="smtpConfig.host" @blur="validateSmtpField('host')" class="form-input" placeholder="smtp.example.com">
              <p v-if="smtpErrors.host" class="text-danger text-sm">{{ smtpErrors.host }}</p>
            </div>

            <div class="form-group flex-1">
              <label class="form-label">
                {{ trans.smtpPort || 'Port' }}
                <HelpTooltip :text="trans.smtpPortTip || 'Cloudflare Workers blocks port 25. Use 465 (implicit TLS) or 587 (STARTTLS).'" />
              </label>
              <input type="number" name="smtp_port" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other" v-model.trim="smtpConfig.port" @blur="validateSmtpField('port')" class="form-input" list="smtp-port-presets" placeholder="465">
              <datalist id="smtp-port-presets">
                <option v-for="port in smtpPortPresets" :key="port" :value="port"></option>
              </datalist>
              <p v-if="smtpErrors.port" class="text-danger text-sm">{{ smtpErrors.port }}</p>
            </div>

            <div class="form-group flex-1">
              <label class="form-label">{{ trans.smtpSecure || 'Encryption' }}</label>
              <select v-model="smtpConfig.secure" @change="validateSmtpField('port')" class="form-select">
                <option value="auto">{{ trans.smtpSecureAuto || 'Auto (by port)' }}</option>
                <option value="tls">{{ trans.smtpSecureTls || 'Implicit TLS (465)' }}</option>
                <option value="starttls">{{ trans.smtpSecureStarttls || 'STARTTLS (587)' }}</option>
              </select>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group flex-1">
              <label class="form-label">{{ trans.smtpUser || 'Username' }}</label>
              <input type="text" name="smtp_user" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other" v-model.trim="smtpConfig.username" @blur="validateSmtpField('username')" class="form-input" placeholder="you@example.com">
              <p v-if="smtpErrors.username" class="text-danger text-sm">{{ smtpErrors.username }}</p>
            </div>

            <div class="form-group flex-1">
              <label class="form-label">{{ trans.smtpPassword || 'Password' }}</label>
              <div class="password-input-wrapper">
                <input type="text" name="smtp_password" autocomplete="new-password" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other" v-model="smtpConfig.password" @blur="validateSmtpField('password')" :class="['form-input', { 'secret-input-masked': !passwordVisible.smtpPassword }]" placeholder="SMTP password / app password">
                <button type="button" class="password-toggle" @click="$emit('toggle-password', 'smtpPassword')">
                  <AppIcon :name="passwordVisible.smtpPassword ? 'eye-off' : 'eye'" :size="15" />
                </button>
              </div>
              <p v-if="smtpErrors.password" class="text-danger text-sm">{{ smtpErrors.password }}</p>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group flex-1">
              <label class="form-label">{{ trans.smtpFrom || 'From' }}</label>
              <input type="text" name="smtp_from" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other" v-model.trim="smtpConfig.from" @blur="validateSmtpField('from')" class="form-input" placeholder="optional, defaults to username">
              <p v-if="smtpErrors.from" class="text-danger text-sm">{{ smtpErrors.from }}</p>
            </div>

            <div class="form-group flex-1">
              <label class="form-label">{{ trans.smtpTo || 'Recipients' }}</label>
              <input type="text" name="smtp_to" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other" v-model.trim="smtpConfig.to" @blur="validateSmtpField('to')" class="form-input" placeholder="a@example.com,b@example.com">
              <p v-if="smtpErrors.to" class="text-danger text-sm">{{ smtpErrors.to }}</p>
            </div>
          </div>
        </div>

        <div v-else class="resource-alert-rule">
          <div class="resource-alert-rule-title">
            <span>{{ trans.customWebhook || 'Custom Webhook' }}</span>
          </div>

          <div class="form-row">
            <div class="form-group flex-1">
              <label class="form-label">{{ trans.webhookUrl || 'Webhook URL' }}</label>
              <div class="password-input-wrapper">
                <input
                  type="text"
                  name="notification_webhook_url"
                  autocomplete="off"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-bwignore="true"
                  data-form-type="other"
                  v-model="settings.notification_webhook_url"
                  :class="['form-input', { 'secret-input-masked': !passwordVisible.notificationWebhookUrl }]"
                  placeholder="https://example.com/webhook"
                >
                <button type="button" class="password-toggle" @click="$emit('toggle-password', 'notificationWebhookUrl')">
                  <AppIcon :name="passwordVisible.notificationWebhookUrl ? 'eye-off' : 'eye'" :size="15" />
                </button>
              </div>
            </div>

            <div class="form-group flex-1">
              <label class="form-label">{{ trans.webhookMethod || 'Method' }}</label>
              <select v-model="settings.notification_webhook_method" class="form-select">
                <option value="POST">POST</option>
                <option value="GET">GET</option>
              </select>
            </div>

            <div v-if="settings.notification_webhook_method !== 'GET'" class="form-group flex-1">
              <label class="form-label">{{ trans.webhookFormat || 'Body Format' }}</label>
              <select v-model="settings.notification_webhook_format" class="form-select">
                <option value="json">JSON</option>
                <option value="form">x-www-form-urlencoded</option>
                <option value="text">Text</option>
              </select>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group flex-1">
              <label class="form-label">{{ trans.webhookHeaders || 'Headers' }}</label>
              <textarea
                v-model="settings.notification_webhook_headers"
                class="form-textarea"
                rows="4"
                placeholder='{"Authorization":"Bearer your-token"}'
              ></textarea>
            </div>

            <div class="form-group flex-1">
              <label class="form-label">
                {{ settings.notification_webhook_method === 'GET' ? (trans.webhookParams || 'Query Params') : (trans.webhookBody || 'Body') }}
              </label>
              <textarea
                v-model="settings.notification_webhook_body"
                class="form-textarea"
                rows="6"
                placeholder='{"title":"{{emoji}} {{event}}","content":"{{notification}}"}'
              ></textarea>
            </div>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group flex-1">
            <label class="form-label">{{ trans.notificationTemplate || 'Notification Template' }}</label>
            <textarea
              v-model="settings.notification_template"
              class="form-textarea"
              rows="5"
              placeholder="{{emoji}}【Serverless Monitor】{{event}}\n\n{{message}}\n\n{{time}}"
            ></textarea>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group flex-1">
            <button type="button" @click="$emit('send-test-notification')" class="btn btn-primary" :disabled="testNotificationLoading" style="display: inline-flex; align-items: center; gap: 6px;">
              <AppIcon :name="testNotificationLoading ? 'spinner' : 'send'" :size="15" />
              <span>{{ trans.sendTestNotification }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- 3. 资源负载告警规则 (Resource Load Alert Rules) -->
      <div class="settings-section full-width">
        <div class="section-title section-title-between">
          <span class="section-title-left">
            <AppIcon name="gauge" :size="16" />
            <span>{{ trans.resourceAlert }}</span>
            <span class="resource-alert-count">[{{ resourceAlertRules.length }}]</span>
            <HelpTooltip :text="trans.resourceAlertTip" />
          </span>
          <button type="button" class="btn btn-primary btn-sm" @click="addResourceAlertRule" style="display: inline-flex; align-items: center; gap: 4px;">
            <AppIcon name="plus" :size="13" />
            <span>{{ trans.resourceAlertAddRule }}</span>
          </button>
        </div>

        <div class="resource-alert-body">
          <div v-if="resourceAlertRules.length === 0" class="resource-alert-empty text-muted text-sm">
            {{ trans.resourceAlertEmpty }}
          </div>

          <div v-for="(rule, index) in resourceAlertRules" :key="rule.id || index" class="resource-alert-rule">
            <div class="resource-alert-rule-title">
              <span>{{ trans.resourceAlertRule }} #{{ index + 1 }}</span>
              <button type="button" class="btn btn-red btn-sm" @click="removeResourceAlertRule(index)">{{ trans.delete }}</button>
            </div>

            <div class="form-row">
              <div class="form-group flex-1">
                <label class="form-label">{{ trans.resourceAlertRuleName }}</label>
                <input
                  :ref="el => setResourceAlertRuleNameInput(rule.id, el)"
                  type="text"
                  v-model="rule.name"
                  class="form-input"
                  :placeholder="trans.resourceAlertRuleNamePlaceholder"
                >
              </div>

              <div class="form-group flex-1">
                <label class="form-label">{{ trans.resourceAlertMetric }}</label>
                <select v-model="rule.metric" class="form-select" @change="normalizeRuleThreshold(rule)">
                  <option v-for="option in resourceAlertMetricOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
                </select>
              </div>

              <div class="form-group flex-1">
                <label class="form-label">{{ trans.resourceAlertThreshold }}</label>
                <input type="number" min="0" :max="resourceAlertThresholdMax(rule.metric)" step="1" v-model="rule.threshold" class="form-input" :placeholder="resourceAlertThresholdPlaceholder(rule.metric)">
              </div>
            </div>

            <div class="form-row">
              <div class="form-group flex-1">
                <label class="form-label">{{ trans.resourceAlertServers }}</label>
                <details class="resource-alert-server-dropdown">
                  <summary class="form-select resource-alert-server-summary">
                    {{ resourceAlertServerSelectLabel(rule) }}
                  </summary>
                  <div class="resource-alert-server-menu">
                    <label v-for="server in resourceAlertServerOptions" :key="server.id" class="resource-alert-server-option">
                      <input
                        type="checkbox"
                        :checked="resourceAlertRuleHasServer(rule, server.id)"
                        :disabled="isLastResourceAlertRuleServer(rule, server.id)"
                        @change="toggleResourceAlertRuleServer(rule, server.id, $event.target.checked)"
                      >
                      <span>{{ server.name }}</span>
                    </label>
                  </div>
                </details>
              </div>

              <div class="form-group flex-1">
                <label class="form-label">{{ trans.resourceAlertInterval }}</label>
                <select v-model="rule.intervalMinutes" class="form-select">
                  <option v-for="option in resourceAlertIntervalOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
                </select>
              </div>

              <div class="form-group flex-1">
                <label class="form-label">{{ trans.resourceAlertMode }}</label>
                <select v-model="rule.mode" class="form-select">
                  <option value="average">{{ trans.resourceAlertModeAverage }}</option>
                  <option value="continuous">{{ trans.resourceAlertModeContinuous }}</option>
                </select>
              </div>
            </div>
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
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import AppIcon from '../../../components/AppIcon.vue'
import HelpTooltip from '../../../components/HelpTooltip.vue'

const props = defineProps({
  trans: { type: Object, required: true },
  settings: { type: Object, required: true },
  servers: { type: Array, default: () => [] },
  passwordVisible: { type: Object, required: true },
  activeTab: { type: String, default: 'alerts' },
  saving: { type: Boolean, default: false },
  testNotificationLoading: { type: Boolean, default: false }
})

defineEmits(['toggle-password', 'save-settings', 'send-test-notification'])

const commonNotificationTimezones = [
  'UTC',
  'Asia/Shanghai',
  'Asia/Hong_Kong',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Los_Angeles'
]
const EXPIRE_REMINDER_DAYS_MAX = 365
const CUSTOM_EXPIRE_REMINDER_VALUE = '__custom__'
const CUSTOM_NOTIFICATION_TIMEZONE_VALUE = '__custom__'
const manualCustomExpireReminder = ref(false)
const manualCustomNotificationTimezone = ref(false)
const isCommonNotificationTimezone = (value) => commonNotificationTimezones.includes(String(value || '').trim())

const isPresetExpireReminder = (value) => {
  const reminder = String(value ?? '').trim()
  return reminder === '0' || (Number.isInteger(Number(reminder)) && Number(reminder) >= 1 && Number(reminder) <= 7)
}

const selectedExpireReminder = computed({
  get: () => {
    const currentReminder = String(props.settings.expire_reminder ?? '').trim()
    if (manualCustomExpireReminder.value || !isPresetExpireReminder(currentReminder)) {
      return CUSTOM_EXPIRE_REMINDER_VALUE
    }
    return currentReminder || '0'
  },
  set: (value) => {
    if (value === CUSTOM_EXPIRE_REMINDER_VALUE) {
      manualCustomExpireReminder.value = true
      const currentReminder = Number(props.settings.expire_reminder)
      if (!Number.isInteger(currentReminder) || currentReminder < 1 || currentReminder > EXPIRE_REMINDER_DAYS_MAX) {
        props.settings.expire_reminder = '8'
      }
      return
    }
    manualCustomExpireReminder.value = false
    props.settings.expire_reminder = value
  }
})

const showCustomExpireReminder = computed(() => selectedExpireReminder.value === CUSTOM_EXPIRE_REMINDER_VALUE)

const markCustomExpireReminder = () => {
  manualCustomExpireReminder.value = true
}

watch(
  () => props.settings,
  () => {
    manualCustomExpireReminder.value = false
  }
)

const selectedNotificationTimezone = computed({
  get: () => {
    const currentTimezone = String(props.settings.notification_timezone || '').trim()
    if (manualCustomNotificationTimezone.value || (currentTimezone && !isCommonNotificationTimezone(currentTimezone))) {
      return CUSTOM_NOTIFICATION_TIMEZONE_VALUE
    }
    return currentTimezone || 'UTC'
  },
  set: (value) => {
    if (value === CUSTOM_NOTIFICATION_TIMEZONE_VALUE) {
      manualCustomNotificationTimezone.value = true
      return
    }
    manualCustomNotificationTimezone.value = false
    props.settings.notification_timezone = value
  }
})

const showCustomNotificationTimezone = computed(() => selectedNotificationTimezone.value === CUSTOM_NOTIFICATION_TIMEZONE_VALUE)

watch(
  () => props.settings.notification_timezone,
  (value) => {
    if (!String(value || '').trim() || isCommonNotificationTimezone(value)) {
      manualCustomNotificationTimezone.value = false
    }
  }
)

const expireNotificationHourOptions = Array.from({ length: 24 }, (_, hour) => String(hour))

const offlineNotifyOptions = computed(() => [
  { value: '0', label: `${props.trans.disabled}` },
  ...[5, 6, 7, 8, 9, 10, 15, 20, 30].map(minutes => {
    const label = props.trans.notifyOfflineMinutes
      ? props.trans.notifyOfflineMinutes.replace('{minutes}', minutes)
      : `${minutes} min`

    return {
      value: String(minutes),
      label: `${label}`
    }
  })
])

const expireReminderOptions = computed(() => [
  { value: '0', label: `${props.trans.disabled}` },
  ...Array.from({ length: 7 }, (_, index) => {
    const days = index + 1
    const label = props.trans.notifyExpireDays
      ? props.trans.notifyExpireDays.replace('{days}', days)
      : `Notify within ${days} days before expiration`

    return {
      value: String(days),
      label: `${label}`
    }
  })
])

// SMTP 通知复用后端 tg_bot_token 字段，采用前缀协议存储：
// smtp://<user>:<pass>@<host>:<port>?from=<from>&to=<a,b>&secure=<auto|tls|starttls>
const SMTP_PORT_PRESETS = ['465', '587']
const smtpPortPresets = SMTP_PORT_PRESETS
const defaultSmtpConfig = () => ({
  host: '',
  port: '465',
  username: '',
  password: '',
  from: '',
  to: '',
  secure: 'auto'
})
const smtpConfig = reactive(defaultSmtpConfig())
const smtpChannelActive = ref(false)
const smtpTokenApplied = ref(false)
const smtpErrors = reactive({ host: '', username: '', password: '', port: '', from: '', to: '' })
const SMTP_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const isSmtpToken = token => String(token || '').trim().toLowerCase().indexOf('smtp:') === 0

const safeDecode = value => {
  try {
    return decodeURIComponent(value)
  } catch (_) {
    return value
  }
}

const buildSmtpToken = cfg => {
  const host = String(cfg.host || '').trim()
  if (!host) return ''
  const userinfo = `${encodeURIComponent(cfg.username || '')}:${encodeURIComponent(cfg.password || '')}`
  const params = new URLSearchParams()
  if (String(cfg.from || '').trim()) params.set('from', String(cfg.from).trim())
  if (String(cfg.to || '').trim()) params.set('to', String(cfg.to).trim())
  if (cfg.secure && cfg.secure !== 'auto') params.set('secure', cfg.secure)
  const query = params.toString()
  const port = String(cfg.port || '').trim()
  return `smtp://${userinfo}@${host}${port ? `:${port}` : ''}${query ? `?${query}` : ''}`
}

const parseSmtpToken = token => {
  try {
    const url = new URL(String(token).trim())
    return {
      host: url.hostname || '',
      port: url.port || '',
      username: safeDecode(url.username || ''),
      password: safeDecode(url.password || ''),
      from: url.searchParams.get('from') || '',
      to: url.searchParams.get('to') || '',
      secure: url.searchParams.get('secure') || 'auto'
    }
  } catch (_) {
    return defaultSmtpConfig()
  }
}

const applySmtpToken = token => {
  Object.assign(smtpConfig, parseSmtpToken(token))
}

const syncSmtpToken = () => {
  const token = buildSmtpToken(smtpConfig)
  if (!smtpTokenApplied.value) {
    if (!token || !smtpConfig.username || !smtpConfig.password) return
    smtpTokenApplied.value = true
  }
  props.settings.tg_bot_token = token
}

const smtpRequiredMessage = () => props.trans.smtpFieldRequired || 'This field is required'

const validateSmtpField = (field) => {
  if (field === 'host' || field === 'username' || field === 'password') {
    const valid = Boolean(String(smtpConfig[field] || '').trim())
    smtpErrors[field] = valid ? '' : smtpRequiredMessage()
    return valid
  }
  if (field === 'port') {
    const port = Number(String(smtpConfig.port || '').trim())
    if (!Number.isInteger(port) || port <= 0 || port > 65535 || port === 25) {
      smtpErrors.port = props.trans.smtpPortInvalid || 'Invalid port (1-65535, port 25 is blocked by Cloudflare Workers)'
      return false
    }
    if (smtpConfig.secure === 'auto' && port !== 465 && port !== 587) {
      smtpErrors.port = props.trans.smtpSecureRequired || 'Ports other than 465/587 require an explicit encryption method'
      return false
    }
    smtpErrors.port = ''
    return true
  }
  if (field === 'from') {
    const value = String(smtpConfig.from || '').trim()
    if (!value) {
      smtpErrors.from = ''
      return true
    }
    if (!SMTP_EMAIL_PATTERN.test(value)) {
      smtpErrors.from = props.trans.smtpInvalidEmail || 'Enter a valid email address, e.g. user@example.com'
      return false
    }
    smtpErrors.from = ''
    return true
  }
  if (field === 'to') {
    const list = String(smtpConfig.to || '')
      .split(',')
      .map(address => address.trim())
      .filter(Boolean)
    if (list.length === 0) {
      smtpErrors.to = props.trans.smtpToRequired || 'At least one recipient email is required'
      return false
    }
    if (list.some(address => !SMTP_EMAIL_PATTERN.test(address))) {
      smtpErrors.to = props.trans.smtpInvalidEmail || 'Enter a valid email address, e.g. user@example.com'
      return false
    }
    smtpErrors.to = ''
    return true
  }
  return true
}

const validateSmtpFields = () => {
  if (notificationChannel.value !== 'smtp') {
    Object.keys(smtpErrors).forEach(key => { smtpErrors[key] = '' })
    return true
  }
  return ['host', 'username', 'password', 'port', 'from', 'to']
    .map(field => validateSmtpField(field))
    .every(Boolean)
}

const notificationChannel = computed({
  get: () => {
    if (props.settings.notification_webhook_enabled) return 'webhook'
    if (smtpChannelActive.value || isSmtpToken(props.settings.tg_bot_token)) return 'smtp'
    return 'builtin'
  },
  set: (value) => {
    if (value === 'webhook') {
      smtpChannelActive.value = false
      props.settings.notification_webhook_enabled = true
      return
    }
    props.settings.notification_webhook_enabled = false
    if (value === 'smtp') {
      if (isSmtpToken(props.settings.tg_bot_token)) {
        applySmtpToken(props.settings.tg_bot_token)
        smtpTokenApplied.value = true
      } else {
        Object.assign(smtpConfig, defaultSmtpConfig())
        smtpTokenApplied.value = false
      }
      smtpChannelActive.value = true
      syncSmtpToken()
      return
    }
    if (isSmtpToken(props.settings.tg_bot_token)) {
      props.settings.tg_bot_token = ''
      props.settings.tg_chat_id = ''
    }
    smtpChannelActive.value = false
    smtpTokenApplied.value = false
  }
})

watch(smtpConfig, () => {
  if (smtpChannelActive.value) {
    syncSmtpToken()
  }
}, { deep: true })

watch(() => props.settings.tg_bot_token, (token) => {
  if (isSmtpToken(token)) {
    smtpChannelActive.value = true
    smtpTokenApplied.value = true
    if (buildSmtpToken(smtpConfig) !== String(token).trim()) {
      applySmtpToken(token)
    }
  }
}, { immediate: true })

const ensureResourceAlertRules = () => {
  if (!Array.isArray(props.settings.resource_alert_rules)) {
    props.settings.resource_alert_rules = []
  }
  const serverIds = props.servers.map(server => String(server.id || '').trim()).filter(Boolean)
  if (serverIds.length > 0) {
    for (const rule of props.settings.resource_alert_rules) {
      if (!Array.isArray(rule.servers) || rule.servers.length === 0) {
        rule.servers = [...serverIds]
      }
    }
  }
  return props.settings.resource_alert_rules
}

const resourceAlertRules = computed(() => ensureResourceAlertRules())
const resourceAlertRuleNameInputs = new Map()

const setResourceAlertRuleNameInput = (ruleId, input) => {
  if (!ruleId) return
  if (input) {
    resourceAlertRuleNameInputs.set(ruleId, input)
  } else {
    resourceAlertRuleNameInputs.delete(ruleId)
  }
}

const resourceAlertMetricOptions = computed(() => [
  { value: 'cpu', label: props.trans.resourceAlertMetricCpu || 'CPU (%)' },
  { value: 'ram', label: props.trans.resourceAlertMetricRam || 'RAM (%)' },
  { value: 'disk', label: props.trans.resourceAlertMetricDisk || 'DISK (%)' },
  { value: 'netIn', label: props.trans.resourceAlertMetricNetIn || 'NET In (Mbps)' },
  { value: 'netOut', label: props.trans.resourceAlertMetricNetOut || 'NET Out (Mbps)' }
])

const resourceAlertIntervalOptions = computed(() => (
  Array.from({ length: 6 }, (_, index) => {
    const minutes = index + 5
    const label = props.trans.resourceAlertIntervalMinutes
      ? props.trans.resourceAlertIntervalMinutes.replace('{minutes}', minutes)
      : `${minutes} min`

    return {
      value: String(minutes),
      label
    }
  })
))

const resourceAlertServerOptions = computed(() => (
  props.servers
    .map(server => ({
      id: String(server.id || '').trim(),
      name: server.name || server.id
    }))
    .filter(server => server.id)
))

const getResourceAlertRuleServerIds = (rule) => (
  Array.isArray(rule.servers)
    ? rule.servers.map(item => String(item || '').trim()).filter(Boolean)
    : []
)

const resourceAlertRuleHasServer = (rule, serverId) => (
  getResourceAlertRuleServerIds(rule).includes(String(serverId))
)

const isLastResourceAlertRuleServer = (rule, serverId) => {
  const selected = getResourceAlertRuleServerIds(rule)
  return selected.length === 1 && selected[0] === String(serverId)
}

const toggleResourceAlertRuleServer = (rule, serverId, checked) => {
  const id = String(serverId || '').trim()
  if (!id) return

  const selected = getResourceAlertRuleServerIds(rule)
  const selectedSet = new Set(selected)
  if (checked) {
    selectedSet.add(id)
  } else if (selectedSet.size > 1) {
    selectedSet.delete(id)
  }
  rule.servers = Array.from(selectedSet)
}

const closeResourceAlertServerDropdowns = (event) => {
  const target = event?.target
  if (!(target instanceof Element)) return
  const currentDropdown = target.closest('.resource-alert-server-dropdown')

  document.querySelectorAll('.resource-alert-server-dropdown[open]').forEach(dropdown => {
    if (dropdown === currentDropdown) return
    dropdown.removeAttribute('open')
  })
}

const resourceAlertServerSelectLabel = (rule) => {
  const options = resourceAlertServerOptions.value
  const total = options.length
  if (total === 0) return props.trans.noServers || 'No servers'

  const optionMap = new Map(options.map(server => [server.id, server.name]))
  const selected = getResourceAlertRuleServerIds(rule).filter(id => optionMap.has(id))
  if (selected.length === total) return `${props.trans.all || 'All'} (${total})`
  if (selected.length === 1) return optionMap.get(selected[0])
  return `${selected.length}/${total} ${props.trans.servers || 'Servers'}`
}

const createRuleId = () => `rule_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
const isNetworkAlertMetric = metric => metric === 'netIn' || metric === 'netOut'
const resourceAlertThresholdPlaceholder = metric => isNetworkAlertMetric(metric) ? '100' : '80'
const resourceAlertThresholdMax = metric => isNetworkAlertMetric(metric) ? 100000 : 100

const normalizeRuleThreshold = (rule) => {
  const threshold = Number(rule.threshold)
  const max = resourceAlertThresholdMax(rule.metric)
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > max) {
    rule.threshold = resourceAlertThresholdPlaceholder(rule.metric)
  }
}

const addResourceAlertRule = () => {
  const rules = ensureResourceAlertRules()
  const metric = 'cpu'
  const rule = {
    id: createRuleId(),
    name: `${props.trans.resourceAlertRule || 'Resource Alert'} ${rules.length + 1}`,
    metric,
    threshold: resourceAlertThresholdPlaceholder(metric),
    servers: resourceAlertServerOptions.value.map(server => server.id),
    intervalMinutes: '5',
    mode: 'average'
  }
  rules.push(rule)
  nextTick(() => {
    const input = resourceAlertRuleNameInputs.get(rule.id)
    input?.focus()
    input?.select()
  })
}

const removeResourceAlertRule = (index) => {
  ensureResourceAlertRules().splice(index, 1)
}

onMounted(() => {
  document.addEventListener('click', closeResourceAlertServerDropdowns)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', closeResourceAlertServerDropdowns)
})

defineExpose({ validateSmtpFields, smtpErrors })
</script>
