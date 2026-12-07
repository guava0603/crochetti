<template>
  <!-- 以圖片替代 editor: one picture (limit 1). It uploads as soon as it is picked; the part only
       stores the URL. -->
  <div class="table-image-input">
    <div v-if="modelValue" class="table-image-input__preview">
      <ComponentTableImage :src="modelValue" :name="name" />
      <ButtonDeleteLight
        class="table-image-input__remove"
        variant="small"
        :aria-label="t('common.delete')"
        :disabled="uploading"
        @click="emit('update:modelValue', '')"
      />
    </div>

    <label
      v-else
      class="table-image-input__pick"
      :class="{ 'is-busy': uploading }"
      :title="uploadLabel"
      :aria-label="uploadLabel"
      :aria-busy="uploading"
    >
      <input
        class="table-image-input__file"
        type="file"
        accept="image/*"
        :disabled="uploading || !componentId"
        @change="handlePick"
      />
      <img class="table-image-input__icon" :src="uploadIconUrl" alt="" aria-hidden="true" draggable="false" />
    </label>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ButtonDeleteLight from '@/components/shared/buttons/ButtonDeleteLight.vue'
import ComponentTableImage from './ComponentTableImage.vue'
import { COMPONENT_IMAGE_MAX_MB, uploadComponentTableImage } from '@/services/storage/componentImages'
import { openError } from '@/services/ui/notice'
import { resolveSettingsIconUrl } from '@/utils/settingsIcon'

defineOptions({ name: 'ComponentTableImageInput' })

const props = defineProps({
  modelValue: { type: String, default: '' },
  componentId: { type: String, default: '' },
  name: { type: String, default: '' }
})

const emit = defineEmits(['update:modelValue'])
const { t } = useI18n({ useScope: 'global' })
const uploading = ref(false)
const uploadIconUrl = resolveSettingsIconUrl('028__upload')
const uploadLabel = computed(() =>
  uploading.value ? t('crochetTable.image.uploading') : t('crochetTable.image.upload')
)

async function handlePick(event) {
  const input = event?.target
  const file = input?.files?.[0]
  if (input) input.value = ''
  if (!file) return

  uploading.value = true
  try {
    const url = await uploadComponentTableImage(props.componentId, file)
    emit('update:modelValue', url)
  } catch (error) {
    console.error('Component table image upload failed:', error)
    openError({
      title: t('common.error'),
      message: error?.code === 'file-too-large'
        ? t('crochetTable.image.tooLarge', { max: COMPONENT_IMAGE_MAX_MB })
        : t('crochetTable.image.uploadFailed'),
      confirmText: t('common.ok')
    })
  } finally {
    uploading.value = false
  }
}
</script>

<style scoped>
.table-image-input__preview {
  position: relative;
}

.table-image-input__remove {
  position: absolute;
  top: 0.4rem;
  right: 0.4rem;
}

.table-image-input__pick {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 7rem;
  border: 1.5px dashed var(--color-border);
  border-radius: var(--radius-card, 0.75rem);
  background: #fff;
  cursor: pointer;
}

.table-image-input__icon {
  /* The glyph fills only the middle of its 40×40 box. */
  width: 4.5rem;
  height: 4.5rem;
  opacity: 0.7;
  pointer-events: none;
}

.table-image-input__pick:hover .table-image-input__icon {
  opacity: 0.9;
}

/* While uploading the icon pulses instead of showing text. */
.table-image-input__pick.is-busy {
  cursor: progress;
}

.table-image-input__pick.is-busy .table-image-input__icon {
  animation: table-image-upload-pulse 1s ease-in-out infinite;
}

@keyframes table-image-upload-pulse {
  0%, 100% { opacity: 0.3; }
  50% { opacity: 0.85; }
}

/* The whole box is the picker; the native input stays out of sight. */
.table-image-input__file {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}
</style>
