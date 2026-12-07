<template>
  <!-- Same layout as the record result-sharing page (RecordPrintPage): glass banner laid over
       the preview, its buttons in the banner's right side. -->
  <Teleport to=".top-banner__side--right">
    <div
      v-if="projectData && !loading && !permissionDenied"
      class="print-banner-actions"
      @click.stop
    >
      <ToolbarButton
        background="glass"
        icon-src="083__setting_edit"
        :aria-label="t('print.editSettings')"
        :title="t('print.editSettings')"
        :disabled="!projectData || loading"
        @click="openSettings"
      />
      <ToolbarButton
        background="glass"
        icon-src="027__download"
        :aria-label="t('project.downloadDesignPage.shareOrDownload')"
        :title="t('project.downloadDesignPage.shareOrDownload')"
        :disabled="!projectData || loading || sharing"
        @click="shareImage"
      />
    </div>
  </Teleport>

  <div class="design-print-shell">
    <div v-if="loading" class="print-page-content print-page-content--centered">
      <p class="print-loading">{{ t('common.loading') }}</p>
    </div>

    <div v-else-if="permissionDenied" class="print-page-content print-page-content--centered">
      <p class="print-no-permission">{{ t('project.noPermission') }}</p>
    </div>

    <section v-else-if="projectData" class="print-page-preview">
      <div class="printed-image-preview">
        <div class="printed-image-preview__display">
          <img
            v-for="(url, idx) in previewUrls"
            :key="url"
            class="printed-image-preview__image"
            :src="url"
            :alt="previewImageAlt(idx)"
          />
          <p v-if="!previewUrls.length && previewLoading" class="printed-image-preview__status">
            {{ t('designPrint.previewLoading') }}
          </p>
        </div>
        <div class="printed-image-preview__source" aria-hidden="true">
          <template v-if="componentMode === COMPONENT_MODES.separate && componentList.length > 1">
            <div class="print-multi">
              <DesignPrintContent
                v-for="(c, idx) in componentList"
                :key="idx"
                :ref="(el) => setContentRef(el, idx)"
                show-printed-domain-border
                :show-project-sections="false"
                remove-printed-area-style
                :project-data="projectData"
                :components="[c]"
                :section-visibility="sectionVisibility"
                :extra-images-settings="extraImagesSettings"
              />
            </div>
          </template>
          <DesignPrintContent
            v-else
            ref="contentRef"
            show-printed-domain-border
            :project-data="projectData"
            :section-visibility="sectionVisibility"
            :extra-images-settings="extraImagesSettings"
          />
        </div>
      </div>
    </section>

    <div v-else class="print-page-content print-page-content--centered">
      <p class="print-not-found">{{ t('project.notFound') }}</p>
    </div>

    <DesignPrintSettingsModal
      v-model:show="showSettingsModal"
      :model-value="sectionVisibility"
      :component-mode="componentMode"
      :extra-images-settings="extraImagesSettings"
      :source-images="sourceImageUrls"
      :show-component-mode="componentList.length > 1"
      :available-keys="availableSectionKeys"
      @save="applySettings"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { usePrintedImagePreview } from '@/composables/usePrintedImagePreview'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

import ToolbarButton from '@/components/shell/layout/ToolbarButton.vue'
import DesignPrintContent from '@/components/features/project/design-print/DesignPrintContent.vue'
import DesignPrintSettingsModal from '@/components/modals/project/DesignPrintSettingsModal.vue'
import { useAppBanner } from '@/composables/appBanner'
import { shareOrDownloadImageBlobs } from '@/utils/downloadImage'
import { openError } from '@/services/ui/notice'
import {
  DEFAULT_DESIGN_PRINT_COMPONENT_MODE,
  DESIGN_PRINT_COMPONENT_MODES,
  loadStoredDesignPrintSettings,
  saveStoredDesignPrintSettings
} from '@/constants/designPrintSections'
import {
  getAvailableDesignPrintSections,
  normalizeDesignSectionVisibilityForAvailable
} from '@/utils/designPrintSectionAvailability'
import { normalizeExtraImagesSettings, normalizeSourceImageUrls } from '@/constants/recordPrintExtraImages'

defineOptions({ name: 'DesignPrintViewMain' })

const props = defineProps({
  currentUser: { type: Object, default: null },
  profile: { type: Object, default: null },
  loading: { type: Boolean, default: true },
  permissionDenied: { type: Boolean, default: false },
  projectData: { type: Object, default: null }
})

const { t } = useI18n({ useScope: 'global' })
const route = useRoute()
const appBanner = useAppBanner()

const projectId = computed(() => String(route.params.project_id || '').trim())
const contentRef = ref(null)
const contentRefs = ref([])
const sharing = ref(false)
const showSettingsModal = ref(false)

const COMPONENT_MODES = DESIGN_PRINT_COMPONENT_MODES

function setContentRef(el, idx) {
  if (!el) return
  contentRefs.value[idx] = el
}

const componentList = computed(() => {
  const list = props.projectData?.component_list
  return Array.isArray(list) ? list : []
})

const availableSectionKeys = computed(() => getAvailableDesignPrintSections(props.projectData))

const sourceImageUrls = computed(() => normalizeSourceImageUrls(props.projectData?.images))

const printSettings = ref(
  loadStoredDesignPrintSettings(projectId.value, availableSectionKeys.value, sourceImageUrls.value)
)

function getCaptureTargets() {
  if (componentMode.value === COMPONENT_MODES.separate && componentList.value.length > 1) {
    return contentRefs.value.filter(Boolean)
  }
  return contentRef.value
}

// Declared before the preview below: it reads componentMode as soon as it is set up.
const sectionVisibility = computed({
  get: () => printSettings.value.sectionVisibility,
  set: (value) => {
    printSettings.value = { ...printSettings.value, sectionVisibility: value }
  }
})

const extraImagesSettings = computed({
  get: () => printSettings.value.extraImages,
  set: (value) => {
    printSettings.value = { ...printSettings.value, extraImages: value }
  }
})

const componentMode = computed({
  get: () => printSettings.value.componentMode || DEFAULT_DESIGN_PRINT_COMPONENT_MODE,
  set: (value) => {
    printSettings.value = { ...printSettings.value, componentMode: value }
  }
})

const { previewUrls, previewLoading, scheduleRefresh } = usePrintedImagePreview(
  getCaptureTargets,
  () => [
    props.projectData,
    props.loading,
    contentRef.value,
    contentRefs.value,
    printSettings.value,
    componentMode.value,
    componentList.value.length
  ]
)

function previewImageAlt(index) {
  if (componentMode.value === COMPONENT_MODES.separate && componentList.value.length > 1) {
    const name = String(componentList.value[index]?.name || '').trim()
    if (name) return t('designPrint.previewAltNamed', { name })
  }
  return t('designPrint.previewAlt')
}

function reloadPrintSettings() {
  printSettings.value = loadStoredDesignPrintSettings(
    projectId.value,
    availableSectionKeys.value,
    sourceImageUrls.value
  )
}

watch(projectId, () => {
  reloadPrintSettings()
})

watch([availableSectionKeys, sourceImageUrls], () => {
  if (!availableSectionKeys.value.length) return
  reloadPrintSettings()
})

watch(
  () => props.loading,
  (loading, wasLoading) => {
    if (wasLoading && !loading && props.projectData) {
      scheduleRefresh()
    }
  }
)



function openSettings() {
  showSettingsModal.value = true
}

function applySettings(payload) {
  const nextVisibility = normalizeDesignSectionVisibilityForAvailable(
    payload?.sectionVisibility,
    availableSectionKeys.value
  )

  const nextExtraImages = normalizeExtraImagesSettings(payload?.extraImages, sourceImageUrls.value)

  printSettings.value = {
    sectionVisibility: nextVisibility,
    componentMode: payload?.componentMode || printSettings.value.componentMode || DEFAULT_DESIGN_PRINT_COMPONENT_MODE,
    extraImages: nextExtraImages
  }

  saveStoredDesignPrintSettings(
    projectId.value,
    printSettings.value,
    availableSectionKeys.value,
    sourceImageUrls.value
  )

  scheduleRefresh()
}

async function shareImage() {
  if (sharing.value) return
  sharing.value = true
  try {
    const captureOptions = { flattenForExport: true, backgroundColor: '#ffffff' }

    if (componentMode.value === COMPONENT_MODES.separate && componentList.value.length > 1) {
      // Capture all components first, then share/download in one go (avoids browsers blocking multi-download).
      const items = []
      for (let i = 0; i < componentList.value.length; i += 1) {
        const inst = contentRefs.value?.[i]
        const name = String(componentList.value[i]?.name || '').trim() || `component-${i + 1}`
        const filename = `${name}.png`

        const blob = await inst?.captureAsPngBlob?.(captureOptions)
        if (blob) items.push({ blob, filename })
      }

      if (items.length) {
        await shareOrDownloadImageBlobs(items)
      }
      return
    }

    await contentRef.value?.shareOrDownload?.(captureOptions)
  } catch (error) {
    console.warn('DesignPrintPage: share image failed', error)
    openError({ title: t('common.error'), message: t('project.downloadDesignPage.exportFailed') })
  } finally {
    sharing.value = false
  }
}

const lastPage = () => {
  window.history.back()
}

onMounted(() => {
  appBanner?.setBanner({
    visible: true,
    variant: 'glass',
    overlay: true,
    transparent: true,
    title: '',
    showBack: true,
    onBack: lastPage
  })
})

onUnmounted(() => {
  appBanner?.resetHandlers()
})
</script>

<style scoped>
/* Mirrors RecordPrintPage: the preview scrolls under the glass banner and above the footer. */
.design-print-shell {
  /* Glass overlay banner: top pad + 60px control + bottom pad + safe area */
  --print-glass-banner-offset: calc(5.25rem + var(--safe-area-top));
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.print-banner-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.print-page-preview {
  position: relative;
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow-x: clip;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: var(--print-glass-banner-offset) 0.75rem calc(var(--app-footer-height) + var(--safe-area-bottom) + 0.75rem);
  box-sizing: border-box;
}

.print-page-content--centered {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--print-glass-banner-offset) 1rem 1rem;
  box-sizing: border-box;
}

.print-multi {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  align-items: center;
}

.print-loading,
.print-not-found,
.print-no-permission {
  color: var(--color-font-note);
  font-weight: 700;
  padding: 1rem 0;
  text-align: center;
}

.print-no-permission {
  font-size: 1.05rem;
  color: var(--color-font-dark);
}
</style>

<style src="@/assets/printed-image-preview.css"></style>
