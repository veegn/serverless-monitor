<template>
  <div id="tab-maintenance" class="tab-content" :class="{ active: activeTab === 'maintenance' }">
    <div class="settings-grid settings-maintenance">
      <CloudflareUsagePanel
        v-if="maintenanceLoaded"
        :key="selectedApiIndex"
        :trans="trans"
        :selected-api-index="selectedApiIndex"
      />

      <div class="settings-section">
        <div class="section-title">
          <AppIcon name="database" :size="16" />
          <span>{{ trans.dbManagement }}</span>
        </div>
        <p class="text-muted text-sm">{{ trans.databaseAutoMigrationHint }}</p>
        <details class="settings-advanced">
          <summary>{{ trans.databaseRepairTools }}</summary>
          <p class="text-muted text-sm">{{ trans.databaseRepairHint }}</p>
          <button type="button" class="btn" :disabled="dbLoading" @click="$emit('open-db-modal', 'upgrade')">{{ trans.runDatabaseRepair }}</button>
        </details>
        <div class="form-row mt-3">
          <div class="form-group flex-1">
            <label class="form-label danger-label" style="display: inline-flex; align-items: center; gap: 4px;">
              <AppIcon name="alert-triangle" :size="14" />
              <span>{{ trans.clearHistory }}</span>
            </label>
            <p class="text-muted mb-2 text-sm">{{ trans.clearHistoryDesc }}</p>
            <button type="button" @click="$emit('open-db-modal', 'clearHistory')" class="btn btn-red btn-lg" :disabled="dbLoading" style="display: inline-flex; align-items: center; gap: 6px;">
              <AppIcon name="trash" :size="15" />
              <span>{{ trans.clearHistory }}</span>
            </button>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <div class="section-title">
          <AppIcon name="download" :size="16" />
          <span>{{ trans.exportServers }} / {{ trans.importServers }}</span>
        </div>

        <div class="form-row">
          <div class="form-group flex-1">
            <label class="form-label">{{ trans.exportServers }}</label>
            <p class="text-muted mb-2 text-sm">{{ trans.exportServersDesc }}</p>
            <button type="button" @click="handleExport" class="btn btn-primary btn-lg" :disabled="dbLoading || exporting" style="display: inline-flex; align-items: center; gap: 6px;">
              <AppIcon :name="exporting ? 'spinner' : 'download'" :size="15" />
              <span>{{ exporting ? trans.exporting : trans.exportServers }}</span>
            </button>
          </div>

          <div class="form-group flex-1">
            <label class="form-label">{{ trans.importServers }}</label>
            <p class="text-muted mb-2 text-sm">{{ trans.importServersDesc }}</p>
            <input
              ref="fileInput"
              type="file"
              accept=".json"
              style="display: none"
              @change="handleFileSelect"
            >
            <button type="button" @click="fileInput && fileInput.click()" class="btn btn-lg" :disabled="dbLoading || importing" style="display: inline-flex; align-items: center; gap: 6px;">
              <AppIcon :name="importing ? 'spinner' : 'upload'" :size="15" />
              <span>{{ importing ? trans.importing : trans.importServers }}</span>
            </button>
          </div>
        </div>

        <div v-if="importResult" class="mt-3">
          <div :class="importResult.success ? 'warning-box' : 'danger-box'" class="mb-2">
            <div class="flex-center-gap-sm">
              <span :style="{ color: importResult.success ? 'var(--accent-green)' : 'var(--accent-red)', fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '4px' }">
                <AppIcon :name="importResult.success ? 'check-circle' : 'x-circle'" :size="15" />
                {{ trans.importResult }}
              </span>
            </div>
            <div class="mt-2 text-sm">
              <span style="color: var(--accent-green)">{{ trans.importedCount }}: {{ importResult.imported }}</span>
              <span class="ml-3" style="color: var(--accent-yellow)">{{ trans.skippedCount }}: {{ importResult.skipped }}</span>
            </div>
            <div v-if="importResult.skippedIds && importResult.skippedIds.length > 0" class="mt-2 text-sm text-muted">
              {{ trans.skippedIds }}: {{ importResult.skippedIds.join(', ') }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import AppIcon from '../../../components/AppIcon.vue'
import CloudflareUsagePanel from './CloudflareUsagePanel.vue'
import { adminApi } from '../../../utils/api.js'

const props = defineProps({
  trans: { type: Object, required: true },
  activeTab: { type: String, default: 'maintenance' },
  dbLoading: { type: Boolean, default: false },
  selectedApiIndex: { type: Number, default: 0 }
})

defineEmits(['open-db-modal'])

const maintenanceLoaded = ref(false)
watch(
  () => props.activeTab,
  (tab) => {
    if (tab === 'maintenance') {
      maintenanceLoaded.value = true
    }
  },
  { immediate: true }
)

const fileInput = ref(null)
const exporting = ref(false)
const importing = ref(false)
const importResult = ref(null)

const handleExport = async () => {
  exporting.value = true
  importResult.value = null
  try {
    const result = await adminApi({ action: 'export_servers' }, props.selectedApiIndex)
    if (!result.error && result.data && result.data.servers) {
      const blob = new Blob([JSON.stringify(result.data.servers, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `servers-backup-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    }
  } catch (e) {
    console.error('Export failed:', e)
  } finally {
    exporting.value = false
  }
}

const handleFileSelect = async (event) => {
  const file = event.target.files[0]
  if (!file) return

  importing.value = true
  importResult.value = null

  try {
    const text = await file.text()
    const servers = JSON.parse(text)

    if (!Array.isArray(servers)) {
      importResult.value = { success: false, imported: 0, skipped: 0, skippedIds: [] }
      return
    }

    const result = await adminApi({ action: 'import_servers', servers }, props.selectedApiIndex)
    if (!result.error && result.data) {
      importResult.value = {
        success: result.data.success,
        imported: result.data.imported || 0,
        skipped: result.data.skipped || 0,
        skippedIds: result.data.skippedIds || []
      }
      if (result.data.imported > 0) {
        window.location.reload()
      }
    } else {
      importResult.value = { success: false, imported: 0, skipped: 0, skippedIds: [] }
    }
  } catch (e) {
    console.error('Import failed:', e)
    importResult.value = { success: false, imported: 0, skipped: 0, skippedIds: [] }
  } finally {
    importing.value = false
    if (fileInput.value) {
      fileInput.value.value = ''
    }
  }
}
</script>
