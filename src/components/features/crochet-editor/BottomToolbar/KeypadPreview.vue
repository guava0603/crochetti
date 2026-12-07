<template>
  <div class="keypad-preview">
    <!-- The caret sits right after the comma, before any note at the same spot. -->
    <template v-for="(node, i) in rowList" :key="i">
      <KeypadCaret v-if="caretHere && caret === i" />
      <RowNoteIcon
        v-for="note in notesAt(i)"
        :key="note.id"
        :note="note"
        :number="noteNumber(note)"
        mode="edit"
        @edit="$emit('edit-note', $event)"
      />
      <KeypadPreviewNode
        :node="node"
        :path="[i]"
        :active-path="activePath"
        :caret="caret"
        @pick="(p) => $emit('pick', p)"
        @update-count="(n) => $emit('update-count', n)"
      />
      <span v-if="i < rowList.length - 1" class="keypad-preview__sep">, </span>
    </template>
    <KeypadCaret v-if="caretHere && caret >= rowList.length" />
    <RowNoteIcon
      v-for="note in notesAt(rowList.length)"
      :key="note.id"
      :note="note"
      :number="noteNumber(note)"
      mode="edit"
      @edit="$emit('edit-note', $event)"
    />
    <span v-if="!rowList.length && !notes.length" class="keypad-preview__empty">…</span>
  </div>
</template>

<script setup>
import { computed, inject, unref } from 'vue'
import KeypadCaret from './KeypadCaret.vue'
import KeypadPreviewNode from './KeypadPreviewNode.vue'
import RowNoteIcon from '@/components/shared/row-note/RowNoteIcon.vue'
import { groupRowNotesByIndex } from '@/utils/rowNotes'

const props = defineProps({
  rowList: { type: Array, default: () => [] },
  activePath: { type: Array, default: () => [] },
  // Insertion point inside the current container (the row itself when activePath is empty).
  caret: { type: Number, default: 0 },
  // 備註 of the row: [{ id, text, index }] (index = top-level nodes before it).
  notes: { type: Array, default: () => [] }
})

defineEmits(['pick', 'update-count', 'edit-note'])

const notesByIndex = computed(() => groupRowNotesByIndex(props.notes, props.rowList.length))
const notesAt = (i) => notesByIndex.value.get(i) || []

// Same numbers as the table (provided by EditingTable, the keypad's parent).
const rowNoteNumbers = inject('rowNoteNumbers', null)
const noteNumber = (note) => unref(rowNoteNumbers)?.get?.(note.id) ?? null

// The caret is drawn in the row list only when no pattern/bundle is selected.
const caretHere = computed(() => props.activePath.length === 0)
</script>

<style scoped>
.keypad-preview {
  font-size: 0.875rem;
  color: var(--color-font-dark);
  line-height: 1.9;
}

.keypad-preview__sep {
  color: var(--color-font-note);
}

.keypad-preview__empty {
  color: var(--color-font-note);
}
</style>
