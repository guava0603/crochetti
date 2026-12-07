<template>
  <!-- Full-screen picture with its own zoom: the app blocks the browser's pinch-zoom, so pinch
       (two fingers), wheel and double-tap are handled here. Drag pans once zoomed in. -->
  <Teleport to="body">
    <div
      v-if="open"
      class="zoom-viewer"
      role="dialog"
      aria-modal="true"
      :aria-label="alt"
      @keydown.esc="close"
    >
      <button
        ref="closeRef"
        type="button"
        class="zoom-viewer__close"
        :aria-label="t('common.close')"
        @click="close"
      >×</button>

      <div
        ref="stageRef"
        class="zoom-viewer__stage"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
        @wheel.prevent="onWheel"
        @dblclick="onDoubleTap"
        @click.self="onBackdropClick"
      >
        <img
          class="zoom-viewer__img"
          :src="src"
          :alt="alt"
          draggable="false"
          :style="imageStyle"
        />
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

defineOptions({ name: 'ZoomableImageViewer' })

const props = defineProps({
  open: { type: Boolean, default: false },
  src: { type: String, default: '' },
  alt: { type: String, default: '' }
})

const emit = defineEmits(['close'])
const { t } = useI18n({ useScope: 'global' })

const MIN_SCALE = 1
const MAX_SCALE = 5
const DOUBLE_TAP_SCALE = 2.5

const scale = ref(1)
const tx = ref(0)
const ty = ref(0)
const stageRef = ref(null)
const closeRef = ref(null)

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

const imageStyle = computed(() => ({
  transform: `translate(${tx.value}px, ${ty.value}px) scale(${scale.value})`
}))

function reset() {
  scale.value = 1
  tx.value = 0
  ty.value = 0
}

// Keep the picture from being dragged fully off screen.
function clampPan() {
  const stage = stageRef.value
  if (!stage || scale.value <= 1) {
    tx.value = 0
    ty.value = 0
    return
  }
  const maxX = (stage.clientWidth * (scale.value - 1)) / 2
  const maxY = (stage.clientHeight * (scale.value - 1)) / 2
  tx.value = clamp(tx.value, -maxX, maxX)
  ty.value = clamp(ty.value, -maxY, maxY)
}

// Zoom to `next`, keeping the point (cx, cy) (relative to the stage center) in place.
function zoomAt(next, cx = 0, cy = 0) {
  const target = clamp(next, MIN_SCALE, MAX_SCALE)
  const ratio = target / scale.value
  tx.value = cx - (cx - tx.value) * ratio
  ty.value = cy - (cy - ty.value) * ratio
  scale.value = target
  clampPan()
}

function centerOffset(clientX, clientY) {
  const rect = stageRef.value?.getBoundingClientRect()
  if (!rect) return { x: 0, y: 0 }
  return { x: clientX - (rect.left + rect.width / 2), y: clientY - (rect.top + rect.height / 2) }
}

// Pointer tracking: one pointer pans, two pinch.
const pointers = new Map()
let pinchStart = null
let panStart = null
let moved = false

function onPointerDown(e) {
  stageRef.value?.setPointerCapture?.(e.pointerId)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  moved = false
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()]
    pinchStart = {
      distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      scale: scale.value,
      center: centerOffset((a.x + b.x) / 2, (a.y + b.y) / 2)
    }
    panStart = null
  } else if (pointers.size === 1) {
    panStart = { x: e.clientX, y: e.clientY, tx: tx.value, ty: ty.value }
  }
}

function onPointerMove(e) {
  if (!pointers.has(e.pointerId)) return
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })

  if (pointers.size >= 2 && pinchStart) {
    const [a, b] = [...pointers.values()]
    const distance = Math.hypot(a.x - b.x, a.y - b.y)
    zoomAt(pinchStart.scale * (distance / pinchStart.distance), pinchStart.center.x, pinchStart.center.y)
    moved = true
    return
  }

  if (panStart && scale.value > 1) {
    tx.value = panStart.tx + (e.clientX - panStart.x)
    ty.value = panStart.ty + (e.clientY - panStart.y)
    clampPan()
    if (Math.abs(e.clientX - panStart.x) + Math.abs(e.clientY - panStart.y) > 4) moved = true
  }
}

function onPointerUp(e) {
  pointers.delete(e.pointerId)
  if (pointers.size < 2) pinchStart = null
  if (pointers.size === 1) {
    const [p] = [...pointers.values()]
    panStart = { x: p.x, y: p.y, tx: tx.value, ty: ty.value }
  } else if (pointers.size === 0) {
    panStart = null
    if (scale.value < 1.02) reset()
  }
}

function onWheel(e) {
  const { x, y } = centerOffset(e.clientX, e.clientY)
  zoomAt(scale.value * Math.exp(-e.deltaY * 0.0015), x, y)
}

function onDoubleTap(e) {
  if (scale.value > 1) {
    reset()
    return
  }
  const { x, y } = centerOffset(e.clientX, e.clientY)
  zoomAt(DOUBLE_TAP_SCALE, x, y)
}

// A plain tap on the dark area (not after a drag / pinch) closes while not zoomed in.
function onBackdropClick() {
  if (moved || scale.value > 1) return
  close()
}

function close() {
  emit('close')
}

function onKeydown(e) {
  if (e.key === 'Escape') close()
}

watch(
  () => props.open,
  (isOpen) => {
    reset()
    pointers.clear()
    if (isOpen) {
      window.addEventListener('keydown', onKeydown)
      nextTick(() => closeRef.value?.focus?.())
    } else {
      window.removeEventListener('keydown', onKeydown)
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.zoom-viewer {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal-top);
  background: rgba(10, 10, 12, 0.92);
}

.zoom-viewer__stage {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  /* All gestures are ours. */
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  cursor: zoom-in;
}

.zoom-viewer__img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  /* Diagrams are often dark lines on a transparent background: keep them readable. */
  background: #fff;
  transform-origin: center center;
  will-change: transform;
  pointer-events: none;
}

.zoom-viewer__close {
  position: absolute;
  top: calc(0.75rem + var(--safe-area-top, 0px));
  right: 0.75rem;
  z-index: 1;
  width: 2.5rem;
  height: 2.5rem;
  border: 0;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-size: 1.6rem;
  line-height: 1;
  cursor: pointer;
}
</style>
