<template>
  <div id="tab-latency" class="tab-content" :class="{ active: activeTab === 'latency' }">
    <div class="settings-grid">
      <!-- 1. 首屏延迟展示配置 (Homepage Latency Display) -->
      <div class="settings-section full-width">
        <div class="section-title">
          <AppIcon name="gauge" :size="16" />
          <span>{{ trans.homepageLatencyDisplay }}</span>
        </div>

        <div class="latency-display-header">
          <div class="checkbox-item no-margin">
            <input type="checkbox" id="cfg_show_three_net_details" v-model="settings.show_three_net_details">
            <label for="cfg_show_three_net_details"><b>{{ trans.showThreeNetDetails }}</b></label>
            <HelpTooltip :text="trans.showThreeNetDetailsTip" />
          </div>

          <div class="latency-quick-actions">
            <button type="button" class="btn btn-sm" @click="resetDefaultHomepageNodes">{{ trans.resetDefaultThreeNet }}</button>
            <button type="button" class="btn btn-sm" @click="selectConfiguredHomepageNodes">{{ trans.selectConfiguredNodes }}</button>
            <button type="button" class="btn btn-sm" @click="clearHomepageNodes">{{ trans.clear }}</button>
          </div>
        </div>

        <p class="text-muted text-sm mb-3">{{ trans.homepageLatencyNodesDesc }}</p>

        <!-- 8 节点快速勾选区 -->
        <div class="latency-node-selector">
          <button
            v-for="def in LATENCY_NODE_DEFS"
            :key="def.key"
            type="button"
            class="latency-node-pill"
            :class="{
              active: isGlobalHomepageSelected(def.key),
              unconfigured: !isGlobalTargetConfigured(def)
            }"
            :aria-pressed="isGlobalHomepageSelected(def.key)"
            @click="toggleGlobalHomepageNode(def.key)"
          >
            <span class="latency-node-pill-slot">{{ def.shortLabel }}</span>
            <span class="latency-node-pill-name">{{ getNodeLabel(def) }}</span>
            <span v-if="getGlobalHomepageOrder(def.key) > 0" class="latency-node-pill-order">#{{ getGlobalHomepageOrder(def.key) }}</span>
            <span v-else-if="!isGlobalTargetConfigured(def)" class="latency-node-pill-muted">{{ trans.notConfigured }}</span>
          </button>
        </div>

        <!-- 已选首屏展示顺序预览与排序 -->
        <div class="latency-order-box">
          <div class="latency-order-title">{{ trans.homepageLatencyOrderLabel }}</div>
          <div v-if="globalHomepageNodes.length > 0" class="latency-order-list">
            <div v-for="(key, index) in globalHomepageNodes" :key="key" class="latency-order-chip">
              <span class="latency-order-index">{{ index + 1 }}</span>
              <span class="latency-order-name">{{ getNodeLabelByKey(key) }}</span>
              <div class="latency-order-controls">
                <button
                  type="button"
                  class="latency-order-btn"
                  :disabled="index === 0"
                  :title="trans.moveUp"
                  @click="moveGlobalHomepageNode(index, -1)"
                >←</button>
                <button
                  type="button"
                  class="latency-order-btn"
                  :disabled="index === globalHomepageNodes.length - 1"
                  :title="trans.moveDown"
                  @click="moveGlobalHomepageNode(index, 1)"
                >→</button>
                <button
                  type="button"
                  class="latency-order-btn is-danger"
                  :title="trans.remove"
                  @click="toggleGlobalHomepageNode(key)"
                >✕</button>
              </div>
            </div>
          </div>
          <p v-else class="text-muted text-sm no-margin">{{ trans.homepageLatencyEmptyHint }}</p>
        </div>

        <div class="alert alert-info latency-compat-note">
          <span>{{ trans.homepageLatencyThemeCompatHint }}</span>
        </div>
      </div>

      <!-- 2. 全局探测节点配置 (Global Latency Probe Nodes) -->
      <div class="settings-section full-width">
        <div class="section-title">
          <AppIcon name="radio" :size="16" />
          <span>{{ trans.pingNodes }}</span>
          <HelpTooltip :text="trans.globalPingNodesTip" />
        </div>

        <div class="ping-node-grid">
          <div v-for="def in LATENCY_NODE_DEFS" :key="def.key" class="ping-node-item">
            <div class="ping-node-item-head">
              <div class="ping-node-item-meta">
                <span class="latency-slot-tag">{{ def.shortLabel }}</span>
                <span class="latency-status-dot" :class="{ active: isGlobalTargetConfigured(def) }">
                  {{ isGlobalTargetConfigured(def) ? trans.configured : trans.notConfigured }}
                </span>
              </div>
              <label class="ping-node-home-toggle">
                <input
                  type="checkbox"
                  :checked="isGlobalHomepageSelected(def.key)"
                  @change="toggleGlobalHomepageNode(def.key)"
                >
                <span>{{ trans.showOnHomepage }}</span>
              </label>
            </div>

            <div class="ping-node-fields">
              <input
                type="text"
                v-model.trim="settings[def.nameField]"
                class="form-input ping-node-name"
                :placeholder="def.fallbackName"
              >
              <span class="ping-node-arrow">→</span>
              <input
                type="text"
                v-model.trim="settings[def.targetField]"
                :class="['form-input', { 'input-invalid': pingNodeErrors[def.targetField] }]"
                :placeholder="def.defaultPlaceholder"
              >
            </div>
            <p v-if="pingNodeErrors[def.targetField]" class="text-red text-sm mt-1">{{ pingNodeErrors[def.targetField] }}</p>
          </div>
        </div>
      </div>

      <!-- 3. 单机延迟探测与首屏展示覆写 (Per-Server Latency & Homepage Overrides) -->
      <div class="settings-section full-width">
        <div class="section-title">
          <AppIcon name="terminal" :size="16" />
          <span>{{ trans.serverLatencyOverrides }}</span>
        </div>

        <div class="latency-server-toolbar">
          <input
            type="text"
            v-model.trim="serverSearch"
            class="form-input latency-server-search"
            :placeholder="trans.searchServerPlaceholder"
          >
          <div class="latency-server-stats">
            <span class="latency-stat-badge">{{ trans.totalServers }}: {{ servers.length }}</span>
            <span class="latency-stat-badge">{{ trans.customProbeServers }}: {{ customProbeServerCount }}</span>
            <span class="latency-stat-badge">{{ trans.customHomepageServers }}: {{ customHomepageServerCount }}</span>
          </div>
        </div>

        <div class="table-wrapper">
          <table class="terminal-table latency-server-table">
            <thead>
              <tr>
                <th>{{ trans.hostname.toUpperCase() }}</th>
                <th>{{ trans.pingMode.toUpperCase() }}</th>
                <th>{{ trans.effectiveProbeNodes.toUpperCase() }}</th>
                <th>{{ trans.homepageDisplayNodes.toUpperCase() }}</th>
                <th>{{ trans.actions.toUpperCase() }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="filteredServers.length === 0">
                <td colspan="5" class="empty-state">{{ trans.noServers }}</td>
              </tr>
              <template v-for="server in filteredServers" :key="server.id">
                <tr>
                  <td>
                    <div class="latency-server-name-cell">
                      <span class="latency-server-name">{{ server.name }}</span>
                      <span class="latency-server-group">{{ server.server_group || trans.default }}</span>
                    </div>
                  </td>
                  <td>
                    <span
                      class="latency-mode-badge"
                      :class="getServerProbeState(server).ping_mode === 'icmp' ? 'is-icmp' : 'is-tcp'"
                    >
                      {{ getServerProbeState(server).ping_mode === 'icmp' ? 'ICMP' : 'TCP' }}
                    </span>
                  </td>
                  <td>
                    <div class="latency-chip-group">
                      <span
                        v-for="item in getEffectiveServerProbes(server)"
                        :key="item.key"
                        class="latency-mini-chip"
                        :class="{ 'is-custom': item.isCustom }"
                        :title="item.target"
                      >
                        {{ item.label }}
                      </span>
                      <span v-if="getEffectiveServerProbes(server).length === 0" class="text-muted text-sm">{{ trans.disabled }}</span>
                    </div>
                  </td>
                  <td>
                    <div class="latency-chip-group">
                      <span
                        class="latency-override-badge"
                        :class="hasServerHomepageOverride(server.id) ? 'is-custom' : 'is-inherit'"
                      >
                        {{ hasServerHomepageOverride(server.id) ? trans.custom : trans.followGlobal }}
                      </span>
                      <span
                        v-for="key in getServerHomepageNodes(server)"
                        :key="key"
                        class="latency-mini-chip"
                      >
                        {{ getNodeLabelByKey(key) }}
                      </span>
                      <span v-if="getServerHomepageNodes(server).length === 0" class="text-muted text-sm">-</span>
                    </div>
                  </td>
                  <td>
                    <div class="latency-row-actions">
                      <button
                        type="button"
                        class="btn btn-sm"
                        :class="{ 'btn-primary': isEditorOpen(server.id, 'homepage') }"
                        :aria-expanded="isEditorOpen(server.id, 'homepage')"
                        @click="toggleRowEditor(server.id, 'homepage')"
                      >
                        {{ trans.homepageDisplayBtn }}
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm"
                        :class="{ 'btn-primary': isEditorOpen(server.id, 'probe') }"
                        :aria-expanded="isEditorOpen(server.id, 'probe')"
                        @click="toggleRowEditor(server.id, 'probe')"
                      >
                        {{ trans.editProbeBtn }}
                      </button>
                    </div>
                  </td>
                </tr>

                <!-- 展开的单机首屏展示节点覆写编辑器 -->
                <tr v-if="isEditorOpen(server.id, 'homepage')" class="latency-override-editor-row">
                  <td colspan="5">
                    <div class="latency-override-editor">
                      <div class="latency-override-editor-head">
                        <span>
                          <strong>{{ server.name }}</strong> · {{ trans.serverHomepageOverrideTitle }}
                        </span>
                        <div class="latency-quick-actions">
                          <button
                            type="button"
                            class="btn btn-sm"
                            @click="applyServerActiveProbesToHomepage(server)"
                          >
                            {{ trans.useServerActiveProbes }}
                          </button>
                          <button
                            type="button"
                            class="btn btn-sm"
                            :disabled="!hasServerHomepageOverride(server.id)"
                            @click="clearServerHomepageOverride(server.id)"
                          >
                            {{ trans.resetFollowGlobal }}
                          </button>
                        </div>
                      </div>

                      <div class="latency-node-selector">
                        <button
                          v-for="def in LATENCY_NODE_DEFS"
                          :key="def.key"
                          type="button"
                          class="latency-node-pill"
                          :class="{
                            active: getServerOverrideDraft(server.id).includes(def.key),
                            unconfigured: !isServerTargetActive(server, def)
                          }"
                          @click="toggleServerHomepageNode(server.id, def.key)"
                        >
                          <span class="latency-node-pill-slot">{{ def.shortLabel }}</span>
                          <span class="latency-node-pill-name">{{ getNodeLabel(def) }}</span>
                          <span
                            v-if="getServerOverrideOrder(server.id, def.key) > 0"
                            class="latency-node-pill-order"
                          >#{{ getServerOverrideOrder(server.id, def.key) }}</span>
                          <span
                            v-else-if="!isServerTargetActive(server, def)"
                            class="latency-node-pill-muted"
                          >{{ isServerTargetExplicitlyDisabled(server, def) ? trans.disabled : trans.notConfigured }}</span>
                        </button>
                      </div>

                      <div v-if="hasServerHomepageOverride(server.id)" class="latency-order-list mt-2">
                        <div
                          v-for="(key, index) in getServerOverrideDraft(server.id)"
                          :key="key"
                          class="latency-order-chip"
                        >
                          <span class="latency-order-index">{{ index + 1 }}</span>
                          <span class="latency-order-name">{{ getNodeLabelByKey(key) }}</span>
                          <div class="latency-order-controls">
                            <button
                              type="button"
                              class="latency-order-btn"
                              :disabled="index === 0"
                              @click="moveServerHomepageNode(server.id, index, -1)"
                            >←</button>
                            <button
                              type="button"
                              class="latency-order-btn"
                              :disabled="index === getServerOverrideDraft(server.id).length - 1"
                              @click="moveServerHomepageNode(server.id, index, 1)"
                            >→</button>
                            <button
                              type="button"
                              class="latency-order-btn is-danger"
                              @click="toggleServerHomepageNode(server.id, key)"
                            >✕</button>
                          </div>
                        </div>
                      </div>
                      <p v-else class="text-muted text-sm mt-2 no-margin">{{ trans.serverHomepageFollowGlobalHint }}</p>
                    </div>
                  </td>
                </tr>

                <!-- 展开的单机探测节点内联编辑器（与首屏展示操作方式保持一致） -->
                <tr v-if="isEditorOpen(server.id, 'probe')" class="latency-override-editor-row">
                  <td colspan="5">
                    <div class="latency-override-editor">
                      <div class="latency-override-editor-head">
                        <span>
                          <strong>{{ server.name }}</strong> · {{ trans.serverProbeEditTitle }}
                        </span>
                        <div class="latency-quick-actions">
                          <div class="latency-mode-switch" role="group" :aria-label="trans.pingMode">
                            <button
                              type="button"
                              class="btn btn-sm"
                              :class="{ 'btn-primary': getServerProbeState(server).ping_mode !== 'icmp' }"
                              @click="updateServerProbeField(server, 'ping_mode', 'tcp')"
                            >TCP</button>
                            <button
                              type="button"
                              class="btn btn-sm"
                              :class="{ 'btn-primary': getServerProbeState(server).ping_mode === 'icmp' }"
                              @click="updateServerProbeField(server, 'ping_mode', 'icmp')"
                            >ICMP</button>
                          </div>
                          <button
                            type="button"
                            class="btn btn-sm"
                            :disabled="!hasServerCustomProbe(server)"
                            @click="resetServerProbeToGlobal(server)"
                          >
                            {{ trans.resetFollowGlobal }}
                          </button>
                        </div>
                      </div>

                      <p
                        v-if="getServerProbeState(server).ping_mode === 'icmp'"
                        class="text-muted text-sm mb-2"
                      >
                        {{ trans.pingModeIcmpRootHint }}
                      </p>

                      <div class="ping-node-grid">
                        <div v-for="def in LATENCY_NODE_DEFS" :key="def.key" class="ping-node-item">
                          <div class="ping-node-item-head">
                            <div class="ping-node-item-meta">
                              <span class="latency-slot-tag">{{ def.shortLabel }}</span>
                              <span class="latency-node-pill-name">{{ getNodeLabel(def) }}</span>
                              <span
                                class="latency-status-dot"
                                :class="getServerProbeNodeStatusClass(server, def)"
                              >
                                {{ getServerProbeNodeStatusText(server, def) }}
                              </span>
                            </div>
                            <div class="latency-probe-node-actions">
                              <button
                                type="button"
                                class="latency-inline-chip-btn"
                                :class="{ active: isServerTargetExplicitlyDisabled(server, def) }"
                                @click="toggleServerProbeNodeDisabled(server, def)"
                              >
                                {{ trans.disableNodeBtn }}
                              </button>
                              <button
                                type="button"
                                class="latency-inline-chip-btn"
                                :disabled="!getServerProbeFieldValue(server, def.targetField)"
                                @click="updateServerProbeField(server, def.targetField, '')"
                              >
                                {{ trans.followGlobal }}
                              </button>
                            </div>
                          </div>

                          <input
                            type="text"
                            autocomplete="off"
                            :value="getServerProbeFieldValue(server, def.targetField)"
                            :class="['form-input', { 'input-invalid': getServerProbeFieldError(server, def.targetField) }]"
                            :placeholder="getServerProbePlaceholder(def)"
                            @input="updateServerProbeField(server, def.targetField, $event.target.value.trim())"
                          >
                          <p v-if="getServerProbeFieldError(server, def.targetField)" class="text-red text-sm mt-1">
                            {{ getServerProbeFieldError(server, def.targetField) }}
                          </p>
                        </div>
                      </div>

                      <p class="text-muted text-sm mt-2 no-margin">{{ trans.serverProbeEditHint }}</p>
                    </div>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- 保存设置按钮 -->
    <div class="settings-save-bar">
      <button
        type="button"
        @click="$emit('save-settings')"
        class="btn btn-primary btn-lg"
        :disabled="saving || hasPingNodeErrors || hasServerProbeErrors"
        style="display: inline-flex; align-items: center; gap: 8px;"
      >
        <AppIcon :name="saving ? 'spinner' : 'save'" :size="16" />
        <span>{{ saving ? trans.saving : trans.saveConfig }}</span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import AppIcon from '../../../components/AppIcon.vue'
import HelpTooltip from '../../../components/HelpTooltip.vue'
import { PING_NODE_FIELDS, validatePingNode } from '../../../utils/pingNode.js'
import {
  DEFAULT_HOMEPAGE_LATENCY_NODES,
  LATENCY_NODE_DEFS,
  LATENCY_NODE_DEF_MAP,
  normalizeHomepageLatencyNodes,
  normalizeHomepageLatencyOverrides
} from '../../../../utils/latencyConfig.js'

const props = defineProps({
  trans: { type: Object, required: true },
  settings: { type: Object, required: true },
  servers: { type: Array, default: () => [] },
  serverProbeDrafts: { type: Object, default: () => ({}) },
  activeTab: { type: String, default: 'latency' },
  saving: { type: Boolean, default: false }
})

const emit = defineEmits(['save-settings', 'update:server-probe-drafts'])

const serverSearch = ref('')
const expandedServerId = ref(null)
const expandedEditorMode = ref(null)

const pingNodeErrorMessage = computed(() => (
  props.trans.invalidPingNodeFormat || 'Use domain, IPv4, or host:port. Port must be 1-65535.'
))

const pingNodeErrors = computed(() => Object.fromEntries(
  PING_NODE_FIELDS.map(field => [
    field,
    validatePingNode(props.settings[field]).valid ? '' : pingNodeErrorMessage.value
  ])
))

const hasPingNodeErrors = computed(() => Object.values(pingNodeErrors.value).some(Boolean))

const hasServerProbeErrors = computed(() => Object.values(props.serverProbeDrafts || {}).some(draft => (
  PING_NODE_FIELDS.some(field => !validatePingNode(draft?.[field]).valid)
)))

const globalHomepageNodes = computed(() => normalizeHomepageLatencyNodes(props.settings.homepage_latency_nodes))

const homepageOverrides = computed(() => normalizeHomepageLatencyOverrides(props.settings.homepage_latency_overrides))

const getNodeLabel = (def) => {
  const name = String(props.settings?.[def.nameField] || '').trim()
  return name || props.trans[def.labelKey] || def.fallbackName
}

const getNodeLabelByKey = (key) => {
  const def = LATENCY_NODE_DEF_MAP[key]
  return def ? getNodeLabel(def) : key
}

const isGlobalTargetConfigured = (def) => Boolean(String(props.settings?.[def.targetField] || '').trim())

const isGlobalHomepageSelected = (key) => globalHomepageNodes.value.includes(key)

const getGlobalHomepageOrder = (key) => {
  const index = globalHomepageNodes.value.indexOf(key)
  return index >= 0 ? index + 1 : 0
}

const updateGlobalHomepageNodes = (nextNodes) => {
  props.settings.homepage_latency_nodes = normalizeHomepageLatencyNodes(nextNodes, [])
}

const toggleGlobalHomepageNode = (key) => {
  const current = [...globalHomepageNodes.value]
  const idx = current.indexOf(key)
  if (idx >= 0) {
    current.splice(idx, 1)
  } else {
    current.push(key)
  }
  updateGlobalHomepageNodes(current)
}

const moveGlobalHomepageNode = (index, delta) => {
  const current = [...globalHomepageNodes.value]
  const target = index + delta
  if (target < 0 || target >= current.length) return
  ;[current[index], current[target]] = [current[target], current[index]]
  updateGlobalHomepageNodes(current)
}

const resetDefaultHomepageNodes = () => {
  updateGlobalHomepageNodes([...DEFAULT_HOMEPAGE_LATENCY_NODES])
}

const selectConfiguredHomepageNodes = () => {
  const configured = LATENCY_NODE_DEFS.filter(isGlobalTargetConfigured).map(def => def.key)
  updateGlobalHomepageNodes(configured.length > 0 ? configured : [...DEFAULT_HOMEPAGE_LATENCY_NODES])
}

const clearHomepageNodes = () => {
  updateGlobalHomepageNodes([])
}

const normalizeRawProbeField = (value) => (
  value === 0 || value === '0' ? '0' : String(value ?? '').trim()
)

const createServerProbeSnapshot = (server) => ({
  ping_mode: server?.ping_mode === 'icmp' ? 'icmp' : 'tcp',
  ...Object.fromEntries(PING_NODE_FIELDS.map(field => [field, normalizeRawProbeField(server?.[field])]))
})

const isProbeSnapshotEqual = (a, b) => (
  a.ping_mode === b.ping_mode &&
  PING_NODE_FIELDS.every(field => a[field] === b[field])
)

const getServerProbeState = (server) => {
  const draft = props.serverProbeDrafts?.[server?.id]
  return draft ? draft : createServerProbeSnapshot(server)
}

const getServerProbeFieldValue = (server, field) => getServerProbeState(server)[field] ?? ''

const getServerProbeFieldError = (server, field) => {
  const value = getServerProbeFieldValue(server, field)
  return validatePingNode(value).valid ? '' : pingNodeErrorMessage.value
}

const getServerProbePlaceholder = (def) => (
  String(props.settings?.[def.targetField] || '').trim() || def.defaultPlaceholder
)

const updateServerProbeSnapshot = (server, nextState) => {
  const base = createServerProbeSnapshot(server)
  const nextDrafts = { ...(props.serverProbeDrafts || {}) }
  if (isProbeSnapshotEqual(base, nextState)) {
    delete nextDrafts[server.id]
  } else {
    nextDrafts[server.id] = nextState
  }
  emit('update:server-probe-drafts', nextDrafts)
}

const updateServerProbeField = (server, field, value) => {
  const current = { ...getServerProbeState(server) }
  current[field] = field === 'ping_mode' ? (value === 'icmp' ? 'icmp' : 'tcp') : value
  updateServerProbeSnapshot(server, current)
}

const toggleServerProbeNodeDisabled = (server, def) => {
  const isDisabled = isServerTargetExplicitlyDisabled(server, def)
  updateServerProbeField(server, def.targetField, isDisabled ? '' : '0')
}

const resetServerProbeToGlobal = (server) => {
  const nextState = {
    ping_mode: 'tcp',
    ...Object.fromEntries(PING_NODE_FIELDS.map(field => [field, '']))
  }
  updateServerProbeSnapshot(server, nextState)
}

const isServerTargetExplicitlyDisabled = (server, def) => {
  const raw = getServerProbeFieldValue(server, def.targetField)
  return raw === 0 || raw === '0'
}

const resolveEffectiveServerTarget = (server, def) => {
  if (isServerTargetExplicitlyDisabled(server, def)) {
    return { active: false, target: '', isCustom: true }
  }
  const serverTarget = String(getServerProbeFieldValue(server, def.targetField)).trim()
  if (serverTarget) {
    return { active: true, target: serverTarget, isCustom: true }
  }
  const globalTarget = String(props.settings?.[def.targetField] ?? '').trim()
  if (globalTarget) {
    return { active: true, target: globalTarget, isCustom: false }
  }
  return { active: false, target: '', isCustom: false }
}

const getServerProbeNodeStatusText = (server, def) => {
  if (isServerTargetExplicitlyDisabled(server, def)) return props.trans.disabled
  if (String(getServerProbeFieldValue(server, def.targetField)).trim()) return props.trans.custom
  return isGlobalTargetConfigured(def) ? props.trans.followGlobal : props.trans.notConfigured
}

const getServerProbeNodeStatusClass = (server, def) => {
  if (isServerTargetExplicitlyDisabled(server, def)) return 'is-disabled'
  if (String(getServerProbeFieldValue(server, def.targetField)).trim()) return 'is-custom'
  return isGlobalTargetConfigured(def) ? 'active' : ''
}

const isServerTargetActive = (server, def) => resolveEffectiveServerTarget(server, def).active

const getEffectiveServerProbes = (server) => LATENCY_NODE_DEFS
  .map(def => {
    const resolved = resolveEffectiveServerTarget(server, def)
    if (!resolved.active) return null
    return {
      key: def.key,
      label: getNodeLabel(def),
      target: resolved.target,
      isCustom: resolved.isCustom
    }
  })
  .filter(Boolean)

const hasServerCustomProbe = (server) => {
  const state = getServerProbeState(server)
  return (
    state.ping_mode === 'icmp' ||
    LATENCY_NODE_DEFS.some(def => String(state[def.targetField] ?? '').trim() !== '')
  )
}

const hasServerHomepageOverride = (serverId) => (
  Boolean(homepageOverrides.value[serverId]?.length)
)

const getServerOverrideDraft = (serverId) => (
  homepageOverrides.value[serverId] || []
)

const getServerOverrideOrder = (serverId, key) => {
  const idx = getServerOverrideDraft(serverId).indexOf(key)
  return idx >= 0 ? idx + 1 : 0
}

const getServerHomepageNodes = (server) => {
  if (hasServerHomepageOverride(server.id)) {
    return homepageOverrides.value[server.id]
  }
  return globalHomepageNodes.value
}

const setServerHomepageOverride = (serverId, nodes) => {
  const next = { ...homepageOverrides.value }
  const normalized = normalizeHomepageLatencyNodes(nodes, [])
  if (normalized.length === 0) {
    delete next[serverId]
  } else {
    next[serverId] = normalized
  }
  props.settings.homepage_latency_overrides = next
}

const toggleServerHomepageNode = (serverId, key) => {
  const current = hasServerHomepageOverride(serverId)
    ? [...homepageOverrides.value[serverId]]
    : []
  const idx = current.indexOf(key)
  if (idx >= 0) {
    current.splice(idx, 1)
  } else {
    current.push(key)
  }
  setServerHomepageOverride(serverId, current)
}

const moveServerHomepageNode = (serverId, index, delta) => {
  const current = [...getServerOverrideDraft(serverId)]
  const target = index + delta
  if (target < 0 || target >= current.length) return
  ;[current[index], current[target]] = [current[target], current[index]]
  setServerHomepageOverride(serverId, current)
}

const clearServerHomepageOverride = (serverId) => {
  setServerHomepageOverride(serverId, [])
}

const applyServerActiveProbesToHomepage = (server) => {
  const activeKeys = getEffectiveServerProbes(server).map(item => item.key)
  if (activeKeys.length > 0) {
    setServerHomepageOverride(server.id, activeKeys)
  }
}

const isEditorOpen = (serverId, mode) => (
  expandedServerId.value === serverId && expandedEditorMode.value === mode
)

const toggleRowEditor = (serverId, mode) => {
  if (isEditorOpen(serverId, mode)) {
    expandedServerId.value = null
    expandedEditorMode.value = null
    return
  }
  expandedServerId.value = serverId
  expandedEditorMode.value = mode
}

const filteredServers = computed(() => {
  const q = serverSearch.value.trim().toLowerCase()
  if (!q) return props.servers
  return props.servers.filter(server => {
    const name = String(server?.name || '').toLowerCase()
    const group = String(server?.server_group || '').toLowerCase()
    return name.includes(q) || group.includes(q)
  })
})

const customProbeServerCount = computed(() => props.servers.filter(hasServerCustomProbe).length)

const customHomepageServerCount = computed(() => props.servers.filter(server => hasServerHomepageOverride(server.id)).length)

defineExpose({ hasPingNodeErrors, hasServerProbeErrors, pingNodeErrors })
</script>
