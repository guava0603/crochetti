<template>
  <!-- 備註 editor, opened from the stitch keypad: add a note at the caret or edit one. -->
  <ModalShell
    :show="show"
    :title="t('rowNote.title')"
    max-width="420px"
    z-level="high"
    @close="emit('update:show', false)"
  >
    <LimitedTextArea
      ref="textRef"
      v-model="draft"
      class="row-note-modal__text"
      :limit="ROW_NOTE_MAX_WORDS"
      :rows="4"
      :placeholder="t('rowNote.placeholder')"
    />

    <template #footer>
      <div class="row-note-modal__actions">
        <button type="button" class="btn-secondary row-note-modal__delete" @click="handleDelete">
          {{ t('common.delete') }}
        </button>
        <button type="button" class="btn-primary" :disabled="!canSave" @click="handleSave">
          {{ t('common.save') }}
        </button>
      </div>
    </template>
  </ModalShell>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ModalShell from '@/components/modals/shell/ModalShell/ModalShell.vue'
import LimitedTextArea from '@/components/shared/inputs/LimitedTextArea.vue'
import { ROW_NOTE_MAX_WORDS, isRowNoteTextValid } from '@/utils/rowNotes'

defineOptions({ name: 'RowNoteEditModal' })

const props = defineProps({
  show: { type: Boolean, default: false },
  // The note's current text ('' for a new note).
  text: { type: String, default: '' }
})

const emit = defineEmits(['update:show', 'save', 'delete'])
const { t } = useI18n({ useScope: 'global' })

const draft = ref('')
const textRef = ref(null)
const canSave = computed(() => isRowNoteTextValid(draft.value))

watch(
  () => props.show,
  async (open) => {
    if (!open) return
    draft.value = props.text || ''
    await nextTick()
    textRef.value?.$el?.querySelector?.('textarea')?.focus?.()
  },
  { immediate: true }
)

function handleSave() {
  if (!canSave.value) return
  emit('save', draft.value.trim())
  emit('update:show', false)
}

// For a new note this simply drops it.
function handleDelete() {
  emit('delete')
  emit('update:show', false)
}
</script>

<style scoped>
.row-note-modal__actions {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  width: 100%;
}

.row-note-modal__delete {
  color: var(--color-warning);
  border-color: var(--color-warning);
}
</style>
