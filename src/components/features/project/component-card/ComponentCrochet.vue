<template>
  <!-- Rows (Crochet) -->
  <div v-if="isEditing" class="rows-subsection">
    <FormSubsection
      wrapper-class="subsection"
      kind="slot"
      :title="t('common.rows')"
      required
    >
      <!-- 以圖片替代: one picture instead of the table (the rows stay, hidden). -->
      <label class="use-image-option">
        <input
          type="checkbox"
          class="use-image-option__input"
          :checked="useImage"
          @change="emit('update:useImage', $event.target.checked)"
        />
        <span>{{ t('crochetTable.image.useImage') }}</span>
      </label>

      <ComponentTableImageInput
        v-if="useImage"
        :model-value="imageUrl"
        :component-id="componentId"
        :name="componentName"
        @update:model-value="(v) => emit('update:imageUrl', v)"
      />
      <EditingTable
        v-else
        v-model="rowListModel"
        v-model:row-groups="rowGroupsModel"
        :verify-row-counts="verifyRowCounts"
      />
    </FormSubsection>

    <HelpIconButton
      class="rows-subsection__help"
      topic-id="crochetTableBasics"
      :aria-label="t('help.crochetTableBasics.aria')"
    />
  </div>

  <FormSubsection
    v-else
    wrapper-class="view-section"
    kind="slot"
    :show-header="false"
  >
    <ComponentTableImage v-if="useImage" :src="imageUrl" :name="componentName" />
    <FixTable
      v-else
      :model-value="rowListModel"
      :row-groups="rowGroupsModel"
    />
  </FormSubsection>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import HelpIconButton from '@/components/shared/help/HelpIconButton.vue'
import FormSubsection from '@/components/features/add-project/form/FormSubsection.vue'
import EditingTable from '@/components/features/crochet-editor/CrochetTable/EditingTable.vue'
import FixTable from '@/components/features/crochet-editor/CrochetTable/FixTable.vue'
import ComponentTableImage from './ComponentTableImage.vue'
import ComponentTableImageInput from './ComponentTableImageInput.vue'

const { t } = useI18n({ useScope: 'global' })

defineOptions({
  name: 'ComponentCardComponentCrochet'
})

const props = defineProps({
  modelValue: { type: Array, required: true },
  rowGroups: { type: Array, default: () => [] },
  isEditing: { type: Boolean, default: false },
  // False for cast-on 其他: no green / yellow / red row-count colors.
  verifyRowCounts: { type: Boolean, default: true },
  // 以圖片替代: show one picture instead of the table.
  useImage: { type: Boolean, default: false },
  imageUrl: { type: String, default: '' },
  componentId: { type: String, default: '' },
  componentName: { type: String, default: '' }
})

const emit = defineEmits(['update:modelValue', 'update:rowGroups', 'update:useImage', 'update:imageUrl'])

const isEditing = computed(() => props.isEditing)

const rowListModel = computed({
  get() {
    return Array.isArray(props.modelValue) ? props.modelValue : []
  },
  set(next) {
    emit('update:modelValue', Array.isArray(next) ? next : [])
  }
})

const rowGroupsModel = computed({
  get() {
    return Array.isArray(props.rowGroups) ? props.rowGroups : []
  },
  set(next) {
    emit('update:rowGroups', Array.isArray(next) ? next : [])
  }
})
</script>

<style scoped>
.use-image-option {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin-bottom: 0.6rem;
  font-size: 0.9rem;
  color: var(--color-font-option);
  cursor: pointer;
  user-select: none;
}

.use-image-option__input {
  width: 1.05rem;
  height: 1.05rem;
  margin: 0;
  accent-color: var(--color-icon-add);
  cursor: pointer;
}
</style>
