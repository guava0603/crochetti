<template>
  <!-- 以圖片替代: the part's picture in place of its stitch table. Tap to open it full screen,
       where it can be zoomed in and out. -->
  <div class="table-image">
    <button
      v-if="src"
      type="button"
      class="table-image__button"
      :aria-label="t('crochetTable.image.open')"
      @click="viewerOpen = true"
    >
      <img class="table-image__img" :src="src" :alt="altText" draggable="false" />
    </button>
    <p v-else class="table-image__empty">{{ t('crochetTable.image.empty') }}</p>

    <ZoomableImageViewer :open="viewerOpen" :src="src" :alt="altText" @close="viewerOpen = false" />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ZoomableImageViewer from '@/components/shared/image/ZoomableImageViewer.vue'

defineOptions({ name: 'ComponentTableImage' })

const props = defineProps({
  src: { type: String, default: '' },
  name: { type: String, default: '' }
})

const { t } = useI18n({ useScope: 'global' })
const viewerOpen = ref(false)
const altText = computed(() => t('crochetTable.image.alt', { name: props.name }))
</script>

<style scoped>
.table-image__button {
  display: block;
  width: 100%;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card, 0.75rem);
  background: #fff;
  overflow: hidden;
  cursor: zoom-in;
}

.table-image__img {
  display: block;
  width: 100%;
  max-height: 60vh;
  object-fit: contain;
}

.table-image__empty {
  margin: 0;
  padding: 1.5rem 1rem;
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-card, 0.75rem);
  text-align: center;
  font-size: 0.85rem;
  color: var(--color-font-note);
}
</style>
