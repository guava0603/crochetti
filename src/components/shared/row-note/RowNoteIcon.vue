<template>
  <!-- 備註 inside a row of stitches: a tiny icon followed by the note's number in its part
       (half height, same color, bottom-aligned). The text itself is listed at the bottom of
       the part card (RowNoteList).
       mode: 'edit' = keypad (a tap asks to edit it), 'passive' = edit table (taps go to the
       row), 'jump' = read-only tables (a tap scrolls to the note in the card's list). -->
  <button
    ref="iconRef"
    type="button"
    class="row-note-icon"
    :class="`row-note-icon--${mode}`"
    :tabindex="mode === 'passive' ? -1 : undefined"
    :aria-label="t('rowNote.iconAria', { n: number ?? '', text: note.text })"
    @click.stop="handleClick"
  >
    <RowNoteMark :number="number" />
  </button>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { scrollToRowNote } from '@/utils/rowNoteJump'
import RowNoteMark from './RowNoteMark.vue'

defineOptions({ name: 'RowNoteIcon' })

const props = defineProps({
  note: { type: Object, required: true },
  // 1…n inside the part; null hides it.
  number: { type: Number, default: null },
  mode: {
    type: String,
    default: 'jump',
    validator: (v) => ['edit', 'passive', 'jump'].includes(v)
  }
})

const emit = defineEmits(['edit'])
const { t } = useI18n({ useScope: 'global' })
const iconRef = ref(null)

function handleClick() {
  if (props.mode === 'passive') return
  if (props.mode === 'edit') {
    emit('edit', props.note)
    return
  }
  scrollToRowNote(iconRef.value, props.note.id)
}
</script>

<style scoped>
.row-note-icon {
  display: inline-flex;
  margin: 0 0.15em;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-icon-add);
  vertical-align: -0.15em;
  line-height: 1;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.row-note-icon--passive {
  pointer-events: none;
  cursor: inherit;
}
</style>
