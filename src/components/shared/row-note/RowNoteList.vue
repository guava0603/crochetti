<template>
  <!-- The part's 備註, numbered like the icons in its table; shown at the bottom of the card. -->
  <section v-if="notes.length" class="row-note-list" :aria-label="t('rowNote.listTitle')">
    <h4 class="row-note-list__title">{{ t('rowNote.listTitle') }}</h4>
    <ol class="row-note-list__items">
      <li
        v-for="note in notes"
        :key="note.id"
        class="row-note-list__item"
        v-bind="rowNoteTargetAttrs(note.id)"
      >
        <RowNoteMark class="row-note-list__num" :number="note.number" />
        <span class="row-note-list__body">
          <span class="row-note-list__text">{{ note.text }}</span>
        </span>
      </li>
    </ol>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { listRowNotes } from '@/utils/rowNotes'
import { rowNoteTargetAttrs } from '@/utils/rowNoteJump'
import RowNoteMark from './RowNoteMark.vue'

defineOptions({ name: 'RowNoteList' })

const props = defineProps({
  // The part's content.row_list.
  rows: { type: Array, default: () => [] }
})

const { t } = useI18n({ useScope: 'global' })
const notes = computed(() => listRowNotes(props.rows))
</script>

<style scoped>
.row-note-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 1.25rem;
}

.row-note-list__title {
  margin: 0;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--color-font-dark);
}

.row-note-list__items {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.row-note-list__item {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.4rem 0.55rem;
  border-radius: 0.5rem;
  scroll-margin: 6rem;
}

/* The same mark as in the table, a little larger, lined up with the first text line. */
.row-note-list__num {
  flex: none;
  font-size: 1.05rem;
  margin-top: 0.1rem;
}

.row-note-list__body {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}

.row-note-list__text {
  font-size: 0.85rem;
  line-height: 1.45;
  color: var(--color-font-dark);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

/* A tap on the icon in the table lands here: a short highlight. */
.row-note-list__item--flash {
  animation: row-note-flash 1.5s ease-out;
}

@keyframes row-note-flash {
  0%, 30% { background: rgb(var(--color-icon-add-rgb) / 0.22); }
  100% { background: transparent; }
}
</style>
