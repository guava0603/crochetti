<template>
  <component :is="backdropComponent" v-if="backdropComponent" />
</template>

<script setup>
import { computed } from 'vue'
import OceanPrintBackdrop from '@/components/features/record/record-print/backdrops/OceanPrintBackdrop.vue'
import DuskPrintBackdrop from '@/components/features/record/record-print/backdrops/DuskPrintBackdrop.vue'
import RecapPrintBackdrop from '@/components/features/record/record-print/backdrops/RecapPrintBackdrop.vue'

const props = defineProps({
  styleId: { type: String, default: 'warm' }
})

const BACKDROP_BY_STYLE = {
  ocean: OceanPrintBackdrop,
  dusk: DuskPrintBackdrop,
  recap: RecapPrintBackdrop
}

const backdropComponent = computed(() => BACKDROP_BY_STYLE[props.styleId] || null)
</script>
