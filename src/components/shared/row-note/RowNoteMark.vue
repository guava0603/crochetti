<template>
  <!-- The 備註 mark: note icon + its number (half height, same color, bottom-aligned).
       Shared by the icons in the tables (RowNoteIcon) and the list under the card (RowNoteList). -->
  <span class="row-note-mark" aria-hidden="true">
    <svg class="row-note-mark__glyph" viewBox="0 0 16 16" focusable="false">
      <path
        d="M3 2.5h10a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 13 11.5H8.2L5 14v-2.5H3A1.5 1.5 0 0 1 1.5 10V4A1.5 1.5 0 0 1 3 2.5Z"
        fill="currentColor"
      />
      <path d="M4.5 5.5h7M4.5 8.2h4.5" stroke="#fff" stroke-width="1.2" stroke-linecap="round" />
    </svg>
    <span v-if="number != null" class="row-note-mark__num">{{ number }}</span>
  </span>
</template>

<script setup>
defineOptions({ name: 'RowNoteMark' })

defineProps({
  number: { type: Number, default: null }
})
</script>

<style scoped>
.row-note-mark {
  display: inline-flex;
  align-items: flex-end;
  gap: 0.05em;
  height: 1.15em;
  color: var(--color-icon-add);
  line-height: 1;
}

.row-note-mark__glyph {
  width: 1.15em;
  height: 1.15em;
  flex: none;
  display: block;
}

.row-note-mark__num {
  font-size: 0.6em;
  font-weight: 800;
  line-height: 1;
}
</style>
