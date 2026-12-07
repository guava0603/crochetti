<template>
  <div ref="recordViewRef" class="record-view">
    <div class="page-content">
      <div class="header-with-time">
        <span class="start-time" v-if="formattedStartTime">{{ $t('record.startAt') }} {{ formattedStartTime }}</span>
      </div>

      <div class="header-with-time">
      </div>

      <div class="record-panel">
        <CarouselWithDot
          ref="componentCarouselRef"
          :items="componentList"
          item-width="100%"
          :disable-gesture="false"
          fit-height-to-active-item
          @active-index-change="handleCarouselActiveIndexChange"
          class="record-component-carousel"
        >
          <template #default="{ item, index }">
            <div class="project-display">
              <div class="component-section">
                <span v-if="isRecordableComponent(item)" class="component-progress-tag">{{ getComponentProgress(index) }}%</span>
                <div class="component-label">{{ getComponentLabel(item, index) }}</div>

                <div
                  v-if="
                    getComponentCastOnLabel(item)
                    || (hasProjectMeta && (getComponentHookLines(item).length > 0 || getComponentYarnLines(item).length > 0))
                  "
                  class="component-meta"
                >
                  <div v-if="getComponentCastOnLabel(item)" class="component-meta__row">
                    <span class="component-meta__label">{{ $t('project.componentMetadata.castOn') }}</span>
                    <span class="component-meta__value">{{ getComponentCastOnLabel(item) }}</span>
                  </div>
                  <div v-if="getComponentHookLines(item).length" class="component-meta__row">
                    <span class="component-meta__label">{{ $t('project.componentMetadata.hook') }}</span>
                    <span class="component-meta__value">{{ getComponentHookLines(item).join('、') }}</span>
                  </div>
                  <div v-if="getComponentYarnLines(item).length" class="component-meta__row">
                    <span class="component-meta__label">{{ $t('project.componentMetadata.yarn') }}</span>
                    <span class="component-meta__value">{{ getComponentYarnLines(item).join('、') }}</span>
                  </div>
                </div>

                <!-- 以圖片替代: the picture instead of the table; progress only via 完成此部位. -->
                <ComponentTableImage
                  v-if="isTableImageMode(item)"
                  :src="getTableImageUrl(item)"
                  :name="getComponentLabel(item, index)"
                />
                <CrochetRecordingTable
                  v-else-if="isRecordableComponent(item)"
                  :ref="setComponentTableRef(index)"
                  :model-value="item.content.row_list"
                  :row-groups="Array.isArray(item?.content?.row_groups) ? item.content.row_groups : []"
                  :component-id="index"
                  :component-name="getComponentLabel(item, index)"
                  @update-end-at="(row_index, crochet_count) => handleUpdateEndAt(index, row_index, crochet_count)"
                  @revert-selection="handleRevertSelection"
                />

                <ComponentCardStitch
                  v-else-if="isStitchComponent(item)"
                  :component="item"
                  :component-list="componentList"
                  :component-index="index"
                />

                <div v-else class="component-not-recordable">
                  <p class="component-not-recordable__title">{{ $t('record.notRecordableTitle') }}</p>
                  <p class="component-not-recordable__desc">{{ $t('record.notRecordableDesc') }}</p>
                </div>

                <!-- Hidden once the component is at 100% (flagged finished, or at its last stitch). -->
                <button
                  v-if="!getComponentIsCompleted(item)"
                  type="button"
                  class="btn-secondary component-finish-button"
                  @click="handleFinishComponentClick(index)"
                >
                  {{ $t('record.finishThisComponent') }}
                </button>

                <!-- 針法備註: the table's numbered notes, at the bottom of the card. -->
                <RowNoteList
                  v-if="isRecordableComponent(item) && !isTableImageMode(item)"
                  :rows="item.content.row_list"
                />
              </div>
            </div>
          </template>
        </CarouselWithDot>
      </div>

      <!-- Status select modal -->
      <UpdateStatus
        v-if="modalState.isStatusSelect && modalState.show"
        :modalStatusId="modalStatusId"
        :modalStatusNote="modalStatusNote"
        :originalStatuses="originalStatuses"
        :recordLinkedStatuses="recordLinkedStatuses"
        :userStatusCatalog="userStatusCatalog"
        :userStatusNotes="userStatusNotes"
        :addStatusNote="addStatusNote"
        :onCancel="modalState.onCancel"
        :onConfirm="modalState.onConfirm"
        :handleModalStatusChange="handleModalStatusChange"
        :cancelAddCustomStatus="cancelAddCustomStatus"
        :confirmAddCustomStatus="confirmAddCustomStatus"
      />
    </div>
  </div>
</template>

<script setup>
import UpdateStatus from '@/components/modals/record/UpdateStatus.vue'
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { completeProjectRecord } from '@/services/firestore/projects'
import { mergeUserRecord, setUserRecord } from '@/services/firestore/records'
import { openConfirmation } from '@/services/ui/confirmation'
import { formatDateTimeCompact } from '@/utils/dateTime'
import { getRecordPreferredStatus, setRecordPendingStatus } from '@/utils/recordStatus'
import { useRecordContext } from '@/composables/recordContext'
import { useSelfDefinedStitchesContext } from '@/composables/selfDefinedStitchesContext'
import { useAchievementStore } from '@/stores/achievementStore'
import { useLatestRecordStore } from '@/stores/latestRecordStore'

import { endAtToSelectionList } from '@/utils/crochetPosition.js'
import {
  clampCrochetCount,
  findRowWithRepeated,
  getLastEndAtForComponent,
  getComponentIsCompleted,
  areAllComponentsCompleted,
  getComponentProgressPercent
} from '@/utils/recordProgressGenerate.js'
import CrochetRecordingTable from '@/components/features/crochet-editor/CrochetTable/RecordingTable.vue'
import RowNoteList from '@/components/shared/row-note/RowNoteList.vue'
import ComponentTableImage from '@/components/features/project/component-card/ComponentTableImage.vue'
import { getTableImageUrl, isTableImageMode } from '@/utils/componentTableImage'
import CarouselWithDot from '@/components/shared/carousel/CarouselWithDot.vue'
import { scrollElementToCenterY, scrollPageToStartY } from '@/utils/recordScroll'
import ComponentCardStitch from '@/components/features/project/component-card/Stitch.vue'
import { DEFAULT_STATUS_ID, originalStatuses } from '@/constants/status.js'
import { MIN_CUSTOM_STATUS_ID } from '@/constants/recordStatusCatalog'
import { useUserRecordStatusCatalog } from '@/composables/useUserRecordStatusCatalog'
import { yarnDisplayLines } from '@/utils/yarnMeta'
import { getComponentCastOnLabel as resolveComponentCastOnLabel } from '@/utils/componentCastOn'

const props = defineProps({
  currentUser: { type: Object, default: null },
  profile: { type: Object, default: null }
})

const statusCatalog = useUserRecordStatusCatalog(
  () => props.profile,
  () => props.currentUser?.uid
)

const route = useRoute()
const router = useRouter()
const { t } = useI18n({ useScope: 'global' })

const recordCtx = useRecordContext()
const selfDefinedCtx = useSelfDefinedStitchesContext()
const achievementStore = useAchievementStore()
const latestRecordStore = useLatestRecordStore()

const projectMaterials = computed(() => {
  const pm = recordCtx?.projectMaterials
  if (!pm) return null
  return (pm && typeof pm === 'object' && 'value' in pm) ? pm.value : pm
})

const projectYarnMetaList = computed(() => {
  const m = projectMaterials.value
  return Array.isArray(m?.yarn) ? m.yarn : []
})

const projectHookMetaList = computed(() => {
  const m = projectMaterials.value
  return Array.isArray(m?.hook) ? m.hook : []
})

const hasProjectMeta = computed(() => {
  return projectYarnMetaList.value.length > 0 || projectHookMetaList.value.length > 0
})

function uniqueTextList(raw) {
  const list = Array.isArray(raw) ? raw : []
  const seen = new Set()
  const out = []
  for (const v of list) {
    const text = String(v ?? '').trim()
    if (!text) continue
    if (seen.has(text)) continue
    seen.add(text)
    out.push(text)
  }
  return out
}

function getComponentHookLines(component) {
  const base = Array.isArray(component?.hook)
    ? component.hook
    : Array.isArray(component?.metadata?.hook)
      ? component.metadata.hook
      : []
  return uniqueTextList(base)
}

function getComponentYarnLines(component) {
  const selection = Array.isArray(component?.yarn)
    ? component.yarn
    : Array.isArray(component?.metadata?.yarn)
      ? component.metadata.yarn
      : []
  const idsOrTypes = uniqueTextList(selection)
  if (projectYarnMetaList.value.length === 0) return idsOrTypes
  return yarnDisplayLines(idsOrTypes, projectYarnMetaList.value)
}

function getComponentCastOnLabel(component) {
  return resolveComponentCastOnLabel(component, t)
}


const recordId = recordCtx?.recordId || ref(route.params.record_id)
const currentRecord = recordCtx?.recordData || ref(null)
const isRecording = ref(false)
const currentTime = ref(Date.now())
const currentUser = computed(() => props.currentUser)

const recordViewRef = ref(null)
const componentCarouselRef = ref(null)
const componentTableRefs = ref([])

const setComponentTableRef = (idx) => (el) => {
  if (!el) return
  componentTableRefs.value[idx] = el
}

const componentList = computed(() => {
  const list = currentRecord.value?.component_list
  return Array.isArray(list) ? list : []
})

const firstIncompleteIdx = computed(() => {
  const list = componentList.value
  for (let i = 0; i < list.length; i += 1) {
    const c = list[i]
    if (c && c.is_completed !== true) return i
  }
  return null
})

const getComponentLabel = (component, cIndex) => {
  const name = component?.name || `Component ${cIndex + 1}`
  const total = Number(component?._instance?.total)
  const idx = Number(component?._instance?.index)
  if (Number.isFinite(total) && total > 1 && Number.isFinite(idx) && idx > 0) {
    return `${name} (${idx}/${total})`
  }
  return name
}

const clampComponentIndex = (idx) => {
  const len = componentList.value.length
  if (len <= 0) return 0
  const n = Number(idx)
  if (!Number.isFinite(n) || n < 0) return 0
  return Math.min(len - 1, n)
}

const selectedComponentIndex = ref(0)

const hasInitializedComponentSelection = ref(false)

watch(
  () => [currentRecord.value?.last_selected_component_index, componentList.value.length],
  () => {
    if (!currentRecord.value) return

    // Requirement: on first enter, jump to the latest unfinished component.
    // Prefer the record's `last_selected_component_index` if it's unfinished; otherwise jump to the first unfinished.
    if (!hasInitializedComponentSelection.value) {
      const isCompletedRecord = currentRecord.value?.is_completed === true
      const lastSelected = clampComponentIndex(currentRecord.value?.last_selected_component_index ?? 0)
      const lastSelectedIsUnfinished = componentList.value?.[lastSelected]?.is_completed !== true
      const firstUnfinished = firstIncompleteIdx.value

      const next = isCompletedRecord
        ? 0
        : (lastSelectedIsUnfinished ? lastSelected : (firstUnfinished != null ? clampComponentIndex(firstUnfinished) : 0))

      selectedComponentIndex.value = next
      currentRecord.value.last_selected_component_index = clampComponentIndex(next)
      hasInitializedComponentSelection.value = true

      // Ensure the carousel view matches the initial selection.
      // Avoid a global selection->scroll watcher to prevent feedback loops
      // that can cancel dot-triggered smooth scrolling.
      void (async () => {
        await nextTick()
        componentCarouselRef.value?.scrollToIndex?.(clampComponentIndex(next))
        await nextTick()
        applySelectionForSelectedComponent()
        scrollToComponentPosition(clampComponentIndex(next))
      })()
      return
    }

    const next = clampComponentIndex(currentRecord.value?.last_selected_component_index ?? 0)
    if (next !== selectedComponentIndex.value) selectedComponentIndex.value = next
  },
  { immediate: true }
)

watch(
  () => selectedComponentIndex.value,
  (idx) => {
    if (currentRecord.value) currentRecord.value.last_selected_component_index = clampComponentIndex(idx)
  }
)

const handleCarouselActiveIndexChange = async (idx) => {
  await nextTick()
  const cIdx = clampComponentIndex(idx)
  const switched = cIdx !== selectedComponentIndex.value
  selectedComponentIndex.value = cIdx
  applySelectionForSelectedComponent()
  if (switched) scrollToComponentPosition(cIdx)
}

// After switching component, bring its position of work into view: the located stitch
// (centered). Only a not-started component has none; then go to the page start.
// Waits for the carousel's height transition (0.25s) so the page has its final height.
let positionScrollToken = 0
const scrollToComponentPosition = async (cIdx) => {
  const token = ++positionScrollToken
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 300))
  if (token !== positionScrollToken) return

  const item = recordViewRef.value?.querySelectorAll('.record-component-carousel .carousel__item')?.[cIdx]
  if (!item) return

  const located = item.querySelector('.located')
  if (located) {
    scrollElementToCenterY(located)
    return
  }
  scrollPageToStartY(item)
}

// NOTE: generate/progress helpers are shared in `src/utils/*`.

const handleRevertSelection = async () => {
  await nextTick()
  applySelectionForSelectedComponent()
}
const isComponentEditing = ref(false)

const isRecordableComponent = (component) => {
  return Array.isArray(component?.content?.row_list)
}

const isStitchComponent = (component) => {
  return component?.type === 'stitch'
}

const currentStatusId = ref(0)
const currentStatusNote = ref('')
const modalStatusId = ref(currentStatusId.value)
const modalStatusNote = ref(currentStatusNote.value)

// Shared modal state
const modalState = ref({
  show: false,
  title: '',
  message: '',
  confirmText: '',
  confirmClass: '',
  onConfirm: () => {},
  onCancel: () => {},
})

function openModal(type) {
  if (type === 'update-status') {
    // Start the dialog on the current status (the "showing" watch below may not exist yet
    // when this runs during setup).
    modalStatusId.value = currentStatusId.value
    modalStatusNote.value = currentStatusNote.value
    // Show a modal to select the current status
    modalState.value = {
      show: true,
      title: t('statusModal.titleEdit'),
      message: '',
      confirmText: t('common.confirm'),
      confirmClass: 'btn-confirm',
      onConfirm: (payload) => {
        const prevFromSlot = currentTimeSlot.value
        const prevStatusId = Number(prevFromSlot?.status_id ?? currentStatusId.value)
        const prevStatusNote = String(prevFromSlot?.status_note ?? currentStatusNote.value ?? '').trim()

        const rawNextId = Number(modalStatusId.value)
        const nextStatusId = Number.isFinite(rawNextId) ? rawNextId : prevStatusId
        const nextStatusNote = (payload && typeof payload === 'object' && 'status_note' in payload)
          ? String(payload.status_note || '').trim()
          : String(currentStatusNote.value || '').trim()

        currentStatusId.value = nextStatusId
        currentStatusNote.value = nextStatusNote
        modalState.value.show = false

        void applyStatusChange({ nextStatusId, nextStatusNote, prevStatusId, prevStatusNote })
      },
      onCancel: () => {
        modalState.value.show = false
      },
      isStatusSelect: true
    }
  }
}

// Footer pencil → ?update-status=<tap id>: open 編輯當前狀態 once the record is loaded,
// then always drop the query (even if the dialog was already open) so the next tap works.
watch(
  () => ({
    updateStatusQuery: route.query['update-status'],
    hasRecord: Boolean(currentRecord.value)
  }),
  ({ updateStatusQuery, hasRecord }) => {
    if (updateStatusQuery === undefined || !hasRecord) return

    if (!(modalState.value?.isStatusSelect && modalState.value?.show)) openModal('update-status')

    const nextQuery = { ...route.query }
    delete nextQuery['update-status']
    router.replace({ query: nextQuery }).catch(() => {})
  },
  { immediate: true }
)


const syncLatestRecordStoreIfNeeded = () => {
  const dock = latestRecordStore?.latestRecordData

  if (!dock || typeof dock !== 'object') return

  const record = currentRecord.value
  if (!record || typeof record !== 'object') return

  const dockId = String(dock?.id || '').trim()
  const rid = String(recordId.value || '').trim()
  if (!dockId || !rid || dockId !== rid) return

  // Keep dock record pointing at the same object as the record page.
  try {
    if (record && typeof record === 'object') record.id = dockId
  } catch {
    // ignore
  }

  if (dock !== record) {
    latestRecordStore.setLatestRecordData(record)
  }
}

const applyStatusChange = async ({ nextStatusId, nextStatusNote, prevStatusId, prevStatusNote }) => {
  if (!currentRecord.value) return
  if (!Array.isArray(currentRecord.value.time_slots)) currentRecord.value.time_slots = []

  const slots = currentRecord.value.time_slots
  const lastIdx = slots.length - 1
  const last = lastIdx >= 0 ? slots[lastIdx] : null

  // 1) If playing: end current slot (keep previous status), then start a new slot immediately.
  if (currentTimeSlot.value && last && last.end === null) {
    const nowIso = new Date().toISOString()

    slots[lastIdx] = {
      ...last,
      end: nowIso,
      status_id: prevStatusId,
      status_note: prevStatusNote
    }

    slots.push({
      start: nowIso,
      end: null,
      status_id: nextStatusId,
      status_note: nextStatusNote,
      end_at_list: (currentRecord.value?.component_list || []).map((comp) => (comp?.end_at ? { ...comp.end_at } : null))
    })

    isRecording.value = true
    await saveRecord()
    syncLatestRecordStoreIfNeeded()
    return
  }

  // 2) If not playing: edit the last slot's status when one exists.
  if (last) {
    last.status_id = nextStatusId
    last.status_note = nextStatusNote
    await saveRecord()
    syncLatestRecordStoreIfNeeded()
    return
  }

  // 3) No time slots yet: persist the chosen status until the first slot starts.
  setRecordPendingStatus(currentRecord.value, {
    statusId: nextStatusId,
    statusNote: nextStatusNote
  })
  await saveRecord()
  syncLatestRecordStoreIfNeeded()
}

// Handler for status select in modal
function handleModalStatusChange(event) {
  const value = event.target.value
  if (value === '__add_custom__') {
    modalStatusId.value = value
  } else {
    modalStatusId.value = Number(value)
  }
}

watch(() => modalState.value.isStatusSelect && modalState.value.show, (showing) => {
  if (showing) {
    modalStatusId.value = currentStatusId.value
    modalStatusNote.value = currentStatusNote.value
  }
})

const userStatusCatalog = computed(() => statusCatalog.catalog.value)
const userStatusNotes = computed(() => statusCatalog.notes.value)

const recordLinkedStatuses = computed(() => {
  return statusCatalog.normalizeRecordLinked(currentRecord.value?.self_defined_status)
})

watch(
  () => currentRecord.value,
  (record) => {
    if (!record) return
    statusCatalog.ensureProfileIncludesRecordStatusData(record).catch((e) => {
      console.warn('RecordOngoing: failed to sync status catalog from record:', e)
    })
  },
  { immediate: true }
)

const addStatusNote = ({ status_id, description }) => {
  statusCatalog.addCustomNote({ statusId: status_id, description }).catch((e) => {
    console.warn('RecordOngoing: failed to save status note:', e)
  })
}

function cancelAddCustomStatus() {
  modalStatusId.value = currentStatusId.value
}

const confirmAddCustomStatus = async (payload) => {
  if (!currentRecord.value) return null

  const arg = payload && typeof payload === 'object' ? payload : { name: String(payload || '').trim() }
  const pickId = Number(arg.statusId)
  if (Number.isFinite(pickId)) {
    if (pickId >= MIN_CUSTOM_STATUS_ID) {
      const entry = statusCatalog.findCatalogStatusById(pickId)
      if (entry) {
        statusCatalog.linkStatusOnRecord(currentRecord.value, entry)
        await saveRecord()
      }
    }
    modalStatusId.value = pickId
    return { id: pickId }
  }

  const name = String(arg.name || '').trim()
  if (!name) return null

  const entry = await statusCatalog.addCustomStatus(name)
  if (!entry) return null

  statusCatalog.linkStatusOnRecord(currentRecord.value, entry)
  modalStatusId.value = entry.id
  await saveRecord()
  return { id: entry.id }
}

// Set selection for each RecordingTable at mount
const applySelectionForSelectedComponent = () => {
  const tableRef = componentTableRefs.value?.[clampComponentIndex(selectedComponentIndex.value)]
  if (!tableRef) return

  const clearSelection = () => {
    if (typeof tableRef.applySelection === 'function') {
      tableRef.applySelection({ row_index: 0, selectionList: [] })
    }
  }

  const cIdx = clampComponentIndex(selectedComponentIndex.value)

  if (!currentRecord.value?.component_list?.[cIdx]) {
    clearSelection()
    return
  }
  const component = currentRecord.value.component_list[cIdx]
  if (!Array.isArray(component?.content?.row_list)) {
    clearSelection()
    return
  }

  // Finished components saved before they kept an end_at: locate their last stitch.
  const endAt = component?.end_at
    || (component?.is_completed === true ? getLastEndAtForComponent(component) : null)
  if (!endAt) {
    clearSelection()
    return
  }

  const base_row = findRowWithRepeated(
    component.content.row_list,
    Array.isArray(component?.content?.row_groups) ? component.content.row_groups : [],
    endAt.row_index
  )
  if (!base_row) {
    clearSelection()
    return
  }

  const baseGenerate = Number(base_row?.content?.generate ?? base_row?.generate ?? 0)
  const nextCrochetCount = clampCrochetCount(endAt?.crochet_count, baseGenerate)
  if (nextCrochetCount !== Number(endAt?.crochet_count)) {
    endAt.crochet_count = nextCrochetCount
    if (component.end_at) currentRecord.value.component_list[cIdx].end_at.crochet_count = nextCrochetCount
  }

  const selectionList = endAtToSelectionList(base_row, endAt, selfDefinedCtx.list.value)
  tableRef.applySelection({ row_index: endAt.row_index, selectionList })
}

const formattedStartTime = computed(() => {
  if (!currentRecord.value?.time_slots?.[0]?.start) return ''

  return formatDateTimeCompact(currentRecord.value.time_slots[0].start, { now: currentTime.value })
})

const lastTimeSlot = computed(() => {
  if (currentRecord.value?.time_slots) {
    const time_slots = currentRecord.value.time_slots
    if (time_slots.length > 0) {
      return time_slots[time_slots.length - 1]
    }
  }
  return null
})

const currentTimeSlot = computed(() => {
  return lastTimeSlot.value && lastTimeSlot.value.end === null ? lastTimeSlot.value : null
})

// Keep local refs consistent even if time slots are updated elsewhere (e.g. footer dock actions).
watch(
  () => currentTimeSlot.value,
  (slot) => {
    isRecording.value = Boolean(slot)
  },
  { immediate: true }
)

watch(
  () => ({
    slot: lastTimeSlot.value,
    pendingId: currentRecord.value?.pending_status_id ?? null,
    pendingNote: currentRecord.value?.pending_status_note ?? null
  }),
  ({ slot }) => {
    if (!slot) {
      const pending = getRecordPreferredStatus(currentRecord.value)
      currentStatusId.value = pending.statusId
      currentStatusNote.value = pending.statusNote
      return
    }

    const nextId = Number(slot?.status_id ?? DEFAULT_STATUS_ID)
    currentStatusId.value = Number.isFinite(nextId) ? nextId : DEFAULT_STATUS_ID
    currentStatusNote.value = String(slot?.status_note || '').trim()
  },
  { immediate: true }
)

const pauseRecording = async () => {
  if (!currentTimeSlot.value) {
    console.warn('No active time slot to pause')
    return
  }

  currentRecord.value.time_slots[currentRecord.value.time_slots.length - 1].end = new Date().toISOString()
  currentRecord.value.time_slots[currentRecord.value.time_slots.length - 1].status_id = currentStatusId.value
  currentRecord.value.time_slots[currentRecord.value.time_slots.length - 1].status_note = currentStatusNote.value
  await saveRecord()
  isRecording.value = false
}

const saveRecord = async () => {
  try {
    if (!currentUser.value) return

    await setUserRecord(currentUser.value.uid, recordId.value, currentRecord.value)
  } catch (error) {
    console.error('Error saving record:', error)
  }
}

const findNextIncompleteComponentIndex = (fromIndex) => {
  const list = componentList.value
  const len = list.length
  if (len <= 0) return null

  const start = clampComponentIndex(fromIndex)
  for (let step = 1; step <= len; step += 1) {
    const idx = (start + step) % len
    const c = list[idx]
    // A part already on its last stitch counts as done even without the 完成 flag.
    if (c && !getComponentIsCompleted(c)) return idx
  }

  return null
}

let finishingRecord = false

// Finish the whole record (all parts done). Runs once at a time: the last-stitch flow and
// the all-parts check can both reach it.
const finishRecordAndNavigate = async () => {
  if (!currentUser.value || !currentRecord.value) return
  if (finishingRecord) return
  finishingRecord = true
  try {
    await finishRecordAndNavigateOnce()
  } finally {
    finishingRecord = false
  }
}

const finishRecordAndNavigateOnce = async () => {
  // Parts that reached their last stitch are finished too.
  for (const c of currentRecord.value.component_list || []) {
    if (c && c.is_completed !== true && getComponentIsCompleted(c)) c.is_completed = true
  }
  currentRecord.value.is_completed = true
  selectedComponentIndex.value = 0
  currentRecord.value.last_selected_component_index = 0

  if (isRecording.value) {
    try {
      await pauseRecording()
    } catch (error) {
      console.warn('[finishRecord] failed to pause recording:', error)
    }
  }

  try {
    await mergeUserRecord(currentUser.value.uid, recordId.value, {
      component_list: currentRecord.value.component_list,
      is_completed: true,
      last_selected_component_index: 0,
      completed_at: new Date().toISOString()
    })

    try {
      await completeProjectRecord(String(currentRecord.value?.project_id || ''), String(recordId.value))
    } catch (error) {
      const code = error?.code || error?.name || ''
      if (String(code).includes('permission') || String(code).includes('unauthorized')) return
      console.warn('[project record tracking] failed to complete project record:', error)
    }
  } catch (error) {
    console.error('[finishRecord] Error updating Firestore:', error)
  }

  if (currentUser.value?.uid) {
    achievementStore.scanAndAwardNow(currentUser.value.uid).catch((e) => {
      console.warn('[achievements] scan after finish record failed:', e)
    })
  }

  await router.push({
    name: 'record',
    params: { record_id: recordId.value },
    query: {
      'result-sharing': '1',
      'add-record-feedback': '1'
    }
  })
}

// 完成此部位: confirm, then mark that component finished (same flow as finishing its
// last stitch: locate the last stitch, move to the next unfinished component or finish).
const handleFinishComponentClick = async (cIdx) => {
  const ok = await openConfirmation({ type: 'finishComponent' })
  if (!ok) return
  selectedComponentIndex.value = clampComponentIndex(cIdx)
  await handleFinishComponent()
}

const handleFinishComponent = async () => {
  if (!currentUser.value) return
  if (!currentRecord.value) return

  const targetIdx = clampComponentIndex(selectedComponentIndex.value)

  const list = currentRecord.value?.component_list
  if (!Array.isArray(list) || !list[targetIdx]) return

  // A finished component stays located on its last row's last stitch
  // (only a not-started component has no end_at).
  currentRecord.value.component_list[targetIdx].end_at = getLastEndAtForComponent(list[targetIdx])
  currentRecord.value.component_list[targetIdx].is_completed = true

  if (isRecording.value) {
    try {
      await pauseRecording()
    } catch (error) {
      console.warn('[finishComponent] failed to pause recording:', error)
    }
  }

  const nextIdx = findNextIncompleteComponentIndex(targetIdx)
  if (nextIdx != null) {
    selectedComponentIndex.value = nextIdx
    currentRecord.value.last_selected_component_index = clampComponentIndex(nextIdx)

    try {
      await mergeUserRecord(currentUser.value.uid, recordId.value, {
        component_list: currentRecord.value.component_list,
        last_selected_component_index: clampComponentIndex(nextIdx)
      })
    } catch (error) {
      console.error('[finishComponent] Error updating Firestore:', error)
    }

    await nextTick()
    componentCarouselRef.value?.scrollToIndex?.(clampComponentIndex(nextIdx))
    await nextTick()
    applySelectionForSelectedComponent()
    return
  }

  await finishRecordAndNavigate()
}

const handleUpdateEndAt = async (componentId, rowIndex, crochetCount) => {
  if (componentId < 0 || rowIndex < 0 || crochetCount < 0) {
    console.warn('[handleUpdateEndAt] Invalid parameters:', componentId, rowIndex, crochetCount)
    isComponentEditing.value = false
    return
  }

  // Align selection to the component being edited.
  selectedComponentIndex.value = clampComponentIndex(componentId)

  const component = currentRecord.value?.component_list?.[componentId]
  if (!component) {
    isComponentEditing.value = false
    return
  }

  const baseRow = findRowWithRepeated(component.content.row_list, component.content.row_groups, rowIndex)
  const baseGenerate = Number(baseRow?.content?.generate ?? baseRow?.generate ?? 0)
  const safeCrochetCount = clampCrochetCount(crochetCount, baseGenerate)

  const prevEndAt = component?.end_at
  const hasPrevEndAt = prevEndAt && typeof prevEndAt === 'object'
  const prevRowIndex = hasPrevEndAt ? Number(prevEndAt?.row_index) : NaN
  const prevCrochetCount = hasPrevEndAt ? Number(prevEndAt?.crochet_count) : NaN

  const didChangeEndAt = !(
    Number.isFinite(prevRowIndex) &&
    Number.isFinite(prevCrochetCount) &&
    prevRowIndex === Number(rowIndex) &&
    prevCrochetCount === Number(safeCrochetCount)
  )

  const isMovingBackward =
    Number.isFinite(prevRowIndex) &&
    Number.isFinite(prevCrochetCount) &&
    (rowIndex < prevRowIndex || (rowIndex === prevRowIndex && safeCrochetCount < prevCrochetCount))

  if (isMovingBackward) {
    const ok = await openConfirmation({
      type: {
        id: 'endAtBeforeCurrent',
        params: {
          name: getComponentLabel(component, componentId),
          fromRow: prevRowIndex,
          fromCrochet: prevCrochetCount,
          toRow: rowIndex,
          toCrochet: safeCrochetCount
        }
      }
    })

    if (!ok) {
      selectedComponentIndex.value = clampComponentIndex(componentId)
      await nextTick()
      componentCarouselRef.value?.scrollToIndex?.(clampComponentIndex(componentId))
      await nextTick()
      applySelectionForSelectedComponent()
      isComponentEditing.value = false
      return
    }
  }

  currentRecord.value.component_list[componentId].end_at = {
    row_index: rowIndex,
    crochet_count: safeCrochetCount
  }

  // Persist current carousel selection along with record updates.
  currentRecord.value.last_selected_component_index = clampComponentIndex(selectedComponentIndex.value)

  try {
    if (!currentUser.value) return
    await mergeUserRecord(currentUser.value.uid, recordId.value, {
      ...currentRecord.value
    })
  } catch (error) {
    console.error('[handleUpdateEndAt] Error updating Firestore:', error)
  }

  // When the user updates progress while recording, ask whether to stop recording.
  // Skip this prompt if this change will immediately trigger the finish-component flow.
  const last = getLastEndAtForComponent(component)
  const willAutoFinishComponent =
    Number(last?.row_index) === Number(rowIndex) &&
    Number(last?.crochet_count) === Number(safeCrochetCount)
  // Every part is now done: the whole record finishes right away.
  const willFinishRecord =
    !willAutoFinishComponent && areAllComponentsCompleted(currentRecord.value?.component_list)

  if (isRecording.value && didChangeEndAt && !willAutoFinishComponent && !willFinishRecord) {
    const wantStop = await openConfirmation({
      type: {
        id: 'stopRecordingAfterEndAtChange',
        params: {
          name: getComponentLabel(component, componentId)
        }
      }
    })

    if (wantStop) {
      try {
        await pauseRecording()
      } catch (error) {
        console.warn('[handleUpdateEndAt] failed to pause recording:', error)
      }
    }
  }

  // Last stitch of the last row: advance to next component or finish record.
  if (willAutoFinishComponent) {
    await handleFinishComponent()
    return
  }

  if (willFinishRecord) await finishRecordAndNavigate()
}

const getComponentProgress = (cIndex) => {
  if (!currentRecord.value?.component_list) return 0

  const component = currentRecord.value.component_list[cIndex]
  if (!Array.isArray(component?.content?.row_list)) return 0
  return getComponentProgressPercent(component)
}


let timerInterval = null
let stopReadyWatch = null

onMounted(() => {
  stopReadyWatch = watch(
    () => [currentUser.value, recordId.value],
    async ([user, rid]) => {
      if (user === undefined) return
      const uid = user?.uid
      if (!uid) return
      if (!rid) return

      await loadRecord()

      if (!timerInterval) {
        timerInterval = setInterval(() => {
          currentTime.value = Date.now()
        }, 1000)
      }

      await nextTick()
      applySelectionForSelectedComponent()

      if (typeof stopReadyWatch === 'function') {
        stopReadyWatch()
        stopReadyWatch = null
      }
    },
    { immediate: true }
  )
})

onUnmounted(() => {
  if (typeof stopReadyWatch === 'function') stopReadyWatch()
  if (timerInterval) clearInterval(timerInterval)
})

const loadRecord = async () => {
  try {
    if (!currentUser.value) return

    if (!recordId.value) {
      router.back()
      return
    }

    if (!recordCtx) {
      console.warn('RecordOngoing: record context missing; cannot load record')
      router.back()
      return
    }

    await recordCtx.loadRecord()
    if (!currentRecord.value) {
      router.back()
      return
    }

    if (lastTimeSlot.value) {
      currentStatusId.value = lastTimeSlot.value.status_id
      currentStatusNote.value = String(lastTimeSlot.value?.status_note || '').trim()
      if (currentTimeSlot.value) {
        isRecording.value = true
      }
    } else {
      const pending = getRecordPreferredStatus(currentRecord.value)
      currentStatusId.value = pending.statusId
      currentStatusNote.value = pending.statusNote
    }

  } catch (error) {
    console.error('Error loading record:', error)
  }
}

watch(isComponentEditing, async (isEditing) => {
  if (isEditing) {
    await nextTick()
    const toolbar = document.querySelector('.crochet-scrollbar')
    if (toolbar && recordViewRef.value) {
      const toolbarHeight = toolbar.offsetHeight
      recordViewRef.value.style.paddingBottom = `${toolbarHeight}px`
    }
  } else {
    if (recordViewRef.value) {
      recordViewRef.value.style.paddingBottom = '0'
    }
  }
})
</script>

<style scoped>
.record-view {
  max-width: 1200px;
  margin: 0 auto;
}

.page-content {
  padding-bottom: var(--padding-bottom-record-options);
}

.header-with-time h1 {
  margin: 0;
  color: var(--color-font-dark);
}

.start-time {
  width: 100%;
  text-align: right;
  font-size: 0.875rem;
  color: var(--color-font-note);
  font-weight: 500;
  padding: 0.4rem 0;
  margin-left: var(--radius-card);
}

.record-panel {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

/* Center the carousel items for this page.
   Use the same sizing model as ProjectView (item-width: 100%). */
.record-component-carousel :deep(.carousel__row) {
  padding-left: 0 !important;
  padding-right: 0 !important;
  gap: 0 !important;
  scroll-padding-left: 0 !important;
  scroll-padding-right: 0 !important;
}

.project-display {
  width: 100%;
  display: flex;
  justify-content: center;
}

/* 完成此部位: right-aligned, sized to its label, with roomy side padding. */
.component-finish-button {
  display: block;
  width: fit-content;
  margin: 1rem 0 0 auto;
  padding-left: 2rem;
  padding-right: 2rem;
}

.component-section {
  width: 100%;
  max-width: 1200px;
  margin-bottom: 2rem;
  background: var(--color-surface-page);
  padding: 1.5rem;
  border-radius: var(--radius-card);
  border: 1px solid var(--color-border);
  position: relative;
}

.component-label {
  font-size: 1.25rem;
  font-weight: 600;
  margin-bottom: 1rem;
  color: var(--color-font-dark);
}

.component-meta {
  margin-top: -0.25rem;
  margin-bottom: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.component-meta__row {
  display: grid;
  grid-template-columns: 4rem 1fr;
  gap: 0.5rem;
  align-items: start;
}

.component-meta__label {
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-font-note);
}

.component-meta__value {
  font-size: 0.95rem;
  color: var(--color-font-dark);
  white-space: pre-wrap;
}

.component-not-recordable {
  padding: 1rem;
  border-radius: 10px;
  border: 1px dashed #d1d5db;
  background: #f9fafb;
  color: var(--color-font-note);
}

.component-not-recordable__title {
  margin: 0 0 0.25rem;
  font-weight: 700;
  color: var(--color-font-dark);
}

.component-not-recordable__desc {
  margin: 0;
  font-size: 0.95rem;
}

.component-progress-tag {
  position: absolute;
  right: 2em;
  top: -1em;
  background: var(--color-icon-add);
  color: #fff;
  font-size: 1.1rem;
  font-weight: 700;
  padding: 0.5em 1.2em;
  border-radius: 2em;
  box-shadow: 0 2px 8px rgb(var(--color-icon-add-rgb) / 0.12);
  z-index: 10;
}

</style>
