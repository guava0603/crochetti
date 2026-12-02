<template>
  <div ref="sheetRef" class="bottom-sheet" :class="{ 'bottom-sheet--resizing': isResizing }" :style="sheetStyle">
    <div
      class="bottom-sheet__scroll"
      ref="gestureEl"
    >
      <div
        class="bottom-sheet__body"
      >
        <div v-if="$slots.header" class="bottom-sheet__header">
          <slot name="header" />
        </div>

        <div
          ref="scrollEl"
          class="bottom-sheet__content"
          :class="{ 'bottom-sheet__content--locked': isScrollLocked }"
        >
          <slot />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'

const props = defineProps({
  /**
   * Percentage of the sheet's available container height.
   * (Container = viewport height minus safe-top minus the sheet's bottom offset.)
   */
  minPct: { type: Number, default: undefined },
  maxPct: { type: Number, default: undefined },
  initialPct: { type: Number, default: undefined },

  /**
   * Back-compat aliases (historical name used "vh" when the container matched the viewport).
   * These are now treated as percentages as well.
   */
  minVh: { type: Number, default: 40 },
  maxVh: { type: Number, default: 80 },
  initialVh: { type: Number, default: undefined },

  /**
   * When true, the sheet height only snaps between min/max.
   * Useful when the sheet contains horizontal carousels (avoid gesture conflicts).
   */
  binarySnap: { type: Boolean, default: false },

  /**
   * When true, the first wheel/touch gesture only expands/collapses the sheet
   * (snaps to min/max) and locks inner scrolling until the gesture ends.
   */
  snapOnFirstGesture: { type: Boolean, default: true },

  /**
   * Optional lowest stop, in vh (share of the viewport height): dragging down below the starting
   * height collapses the sheet to this peek height. Off by default (two stops: middle and up);
   * only the home page turns it on.
   */
  peekVh: { type: Number, default: 0 },

  /**
   * Optional prefix to expose live sizing info as global CSS variables.
   * Example: cssVarPrefix="project" ->
   *   --project-bottom-sheet-height: <px>
   *   --project-bottom-sheet-pct: <number>
   */
  cssVarPrefix: { type: String, default: '' }
})

function clampNumber(v, min, max) {
  const n = Number(v)
  if (!Number.isFinite(n)) return min
  return Math.max(min, Math.min(max, n))
}

function resolveNumber(v, fallback) {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

const minPctProp = computed(() => {
  const min = resolveNumber(props.minPct, props.minVh)
  const max = resolveNumber(props.maxPct, props.maxVh)
  return Math.min(min, max)
})

const maxPctProp = computed(() => {
  const min = resolveNumber(props.minPct, props.minVh)
  const max = resolveNumber(props.maxPct, props.maxVh)
  return Math.max(min, max)
})

// The sheet should never collapse below its initial height.
const effectiveMinPct = computed(() => {
  if (props.binarySnap) return minPctProp.value
  const init = resolveNumber(props.initialPct, props.initialVh)
  if (!Number.isFinite(init)) return minPctProp.value
  return clampNumber(init, minPctProp.value, maxPctProp.value)
})

const effectiveMaxPct = computed(() => maxPctProp.value)

// Peek stop (peekVh of the viewport) as a share of the sheet container. Only used when it is
// below the regular minimum.
const peekPct = computed(() => {
  const vh = Number(props.peekVh)
  if (!Number.isFinite(vh) || vh <= 0) return null
  const pct = (viewportHeightPx() * vh) / 100 / Math.max(1, containerHeightPx.value) * 100
  return pct < effectiveMinPct.value - 0.5 ? pct : null
})

// The lowest the sheet can go: the peek stop when there is one.
const lowestPct = computed(() => peekPct.value ?? effectiveMinPct.value)

function midpointVh() {
  return (effectiveMinPct.value + effectiveMaxPct.value) / 2
}

function snapToMin() {
  currentPct.value = effectiveMinPct.value
}

function snapToMax() {
  currentPct.value = effectiveMaxPct.value
}

// Binary snap: one stop per gesture, peek ↔ min ↔ max.
let steppedThisGesture = false
function snapOneStop(deltaY) {
  if (steppedThisGesture || !deltaY) return
  const stops = [peekPct.value, effectiveMinPct.value, effectiveMaxPct.value].filter((v) => v != null)
  const cur = currentPct.value
  const next = deltaY > 0
    ? stops.find((v) => v > cur + 0.01)
    : [...stops].reverse().find((v) => v < cur - 0.01)
  if (next == null) return
  currentPct.value = next
  steppedThisGesture = true
}

// Free drag: the sheet follows the finger / mouse, then on release moves exactly one stop
// (down ↔ middle ↔ up) in the drag direction, counted from the stop the drag started on.
// A drag past the last stop stays there.
let gestureStartPct = null
const SETTLE_MIN_MOVE_PCT = 1

function beginGesture() {
  gestureStartPct = currentPct.value
}

function nearestStop(stops, pct) {
  return stops.reduce((best, v) => (Math.abs(v - pct) < Math.abs(best - pct) ? v : best), stops[0])
}

function settleAfterGesture() {
  steppedThisGesture = false
  const startPct = gestureStartPct
  gestureStartPct = null
  if (props.binarySnap || startPct == null) return

  const stops = [peekPct.value, effectiveMinPct.value, effectiveMaxPct.value].filter((v) => v != null)
  const from = nearestStop(stops, startPct)
  const moved = currentPct.value - startPct
  if (Math.abs(moved) < SETTLE_MIN_MOVE_PCT) {
    currentPct.value = from
    return
  }
  const i = stops.indexOf(from)
  const next = moved > 0 ? stops[Math.min(stops.length - 1, i + 1)] : stops[Math.max(0, i - 1)]
  currentPct.value = next
}

function snapToNearestEndpoint() {
  const mid = midpointVh()
  if (currentPct.value >= mid) snapToMax()
  else snapToMin()
}

function getInitialSheetPct() {
  const initial = clampNumber(
    resolveNumber(props.initialPct, props.initialVh ?? props.minVh),
    minPctProp.value,
    maxPctProp.value
  )

  if (!props.binarySnap) {
    return clampNumber(initial, effectiveMinPct.value, effectiveMaxPct.value)
  }

  // Binary snap: start at nearest endpoint.
  return initial >= (minPctProp.value + maxPctProp.value) / 2
    ? effectiveMaxPct.value
    : effectiveMinPct.value
}

const currentPct = ref(getInitialSheetPct())
const containerHeightPx = ref(1)

watch(
  () => [props.minPct, props.maxPct, props.initialPct, props.minVh, props.maxVh, props.initialVh],
  () => {
    const atPeek = peekPct.value != null && currentPct.value < effectiveMinPct.value - 0.01
    if (atPeek) return
    currentPct.value = clampNumber(currentPct.value, effectiveMinPct.value, effectiveMaxPct.value)
    if (props.binarySnap) snapToNearestEndpoint()
  }
)

const sheetStyle = computed(() => ({
  '--bottom-sheet-pct': String(currentPct.value),
  '--bottom-sheet-min-pct': String(effectiveMinPct.value),
  '--bottom-sheet-max-pct': String(effectiveMaxPct.value),
  height: `${Math.max(1, (containerHeightPx.value * currentPct.value) / 100)}px`
}))

const sheetRef = ref(null)
const scrollEl = ref(null)
const gestureEl = ref(null)

const isCollapsed = computed(() => currentPct.value <= lowestPct.value + 0.01)
const isExpanded = computed(() => currentPct.value >= effectiveMaxPct.value - 0.01)

// While not fully expanded, keep content from scrolling; wheel/touch should resize the sheet.
const isScrollLocked = computed(() => props.snapOnFirstGesture && !isExpanded.value)

function viewportHeightPx() {
  const vv = window?.visualViewport
  if (vv && typeof vv.height === 'number' && vv.height > 0) return vv.height
  const h = window?.innerHeight
  return typeof h === 'number' && h > 0 ? h : 1
}

const cssVarResolverEl = ref(null)

function ensureCssVarResolverEl() {
  if (cssVarResolverEl.value) return
  const el = document.createElement('div')
  el.style.position = 'fixed'
  el.style.left = '0'
  el.style.width = '0'
  el.style.height = '0'
  el.style.visibility = 'hidden'
  el.style.pointerEvents = 'none'
  document.body.appendChild(el)
  cssVarResolverEl.value = el
}

function resolveCssVarPx(varName) {
  try {
    ensureCssVarResolverEl()
    const el = cssVarResolverEl.value
    if (!el) return 0
    el.style.top = `var(${varName})`
    const raw = window.getComputedStyle(el).top
    const n = Number.parseFloat(String(raw || '').trim())
    return Number.isFinite(n) ? n : 0
  } catch {
    return 0
  }
}

function exposedVarName(suffix) {
  const prefix = String(props.cssVarPrefix || '').trim()
  if (!prefix) return ''
  return `--${prefix}-${suffix}`
}

function updateExposedCssVars() {
  const prefix = String(props.cssVarPrefix || '').trim()
  if (!prefix) return
  const root = document?.documentElement
  if (!root?.style?.setProperty) return

  const heightPx = Math.max(1, (containerHeightPx.value * currentPct.value) / 100)
  root.style.setProperty(exposedVarName('bottom-sheet-height'), `${heightPx}px`)
  root.style.setProperty(exposedVarName('bottom-sheet-pct'), String(currentPct.value))
}

function clearExposedCssVars() {
  const prefix = String(props.cssVarPrefix || '').trim()
  if (!prefix) return
  const root = document?.documentElement
  if (!root?.style?.removeProperty) return
  root.style.removeProperty(exposedVarName('bottom-sheet-height'))
  root.style.removeProperty(exposedVarName('bottom-sheet-pct'))
}

watch(
  () => [props.cssVarPrefix, currentPct.value, containerHeightPx.value],
  () => updateExposedCssVars(),
  { immediate: true }
)

function bottomOffsetPx() {
  try {
    const el = sheetRef.value
    if (!el) return 0
    const raw = window.getComputedStyle(el).bottom
    const n = Number.parseFloat(String(raw || '').trim())
    return Number.isFinite(n) ? n : 0
  } catch {
    return 0
  }
}

function updateContainerHeight() {
  const h = viewportHeightPx()
  const safeTop = resolveCssVarPx('--safe-area-top')
  const bottom = bottomOffsetPx()
  // Container = vertical space between safe-top and the sheet baseline (bottom offset).
  containerHeightPx.value = Math.max(1, h - safeTop - bottom)
}

function applySheetDeltaPx(deltaPx) {
  const px = Number(deltaPx)
  if (!Number.isFinite(px) || px === 0) return
  const base = containerHeightPx.value
  const pct = base > 0 ? (px / base) * 100 : 0
  if (!Number.isFinite(pct) || pct === 0) return
  currentPct.value = clampNumber(currentPct.value + pct, lowestPct.value, effectiveMaxPct.value)
}

function sheetAtTop() {
  const el = scrollEl.value
  const st = el && typeof el.scrollTop === 'number' ? el.scrollTop : 0
  return st <= 0
}

function sheetAtBottom() {
  const el = scrollEl.value
  if (!el) return false
  const st = typeof el.scrollTop === 'number' ? el.scrollTop : 0
  const ch = typeof el.clientHeight === 'number' ? el.clientHeight : 0
  const sh = typeof el.scrollHeight === 'number' ? el.scrollHeight : 0
  return st + ch >= sh - 1
}

let wheelUnlockTimer = null
const wheelLocked = ref(false)

function preventDefaultIfCancelable(e) {
  if (e?.cancelable) e.preventDefault()
}

function lockWheelUntilIdle(idleMs = 160) {
  wheelLocked.value = true
  if (wheelUnlockTimer) window.clearTimeout(wheelUnlockTimer)
  wheelUnlockTimer = window.setTimeout(() => {
    wheelLocked.value = false
    wheelUnlockTimer = null
    settleAfterGesture()
  }, idleMs)
}

function handleWheel(e) {
  if (!e) return

  const deltaX = typeof e.deltaX === 'number' ? e.deltaX : 0
  const deltaY = typeof e.deltaY === 'number' ? e.deltaY : 0

  // Let horizontal trackpad scroll gestures through (e.g. carousels in the sheet).
  if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 0) return

  if (!props.snapOnFirstGesture) return

  if (!wheelLocked.value) beginGesture()

  // While a single wheel gesture is ongoing, keep consuming events so content doesn't scroll.
  if (wheelLocked.value) {
    preventDefaultIfCancelable(e)
    if (scrollEl.value) scrollEl.value.scrollTop = 0
    applySheetDeltaPx(deltaY)
    lockWheelUntilIdle()
    return
  }

  // Prevent wheel chaining to the page when the sheet can't scroll.
  if (sheetAtTop() && isCollapsed.value && deltaY < 0) {
    preventDefaultIfCancelable(e)
    // Don't allow the page behind to scroll.
    return
  }
  if (sheetAtBottom() && isExpanded.value && deltaY > 0) {
    preventDefaultIfCancelable(e)
    // At bottom: block page scroll chaining but NEVER jump to top.
    return
  }

  // If not fully expanded, interpret wheel as resizing.
  if (!isExpanded.value) {
    preventDefaultIfCancelable(e)
    if (scrollEl.value) scrollEl.value.scrollTop = 0
    if (props.binarySnap) snapOneStop(deltaY)
    else applySheetDeltaPx(deltaY)
    lockWheelUntilIdle()
    return
  }

  // When fully expanded, allow inner scrolling; but at top, wheel-up collapses smoothly.
  if (sheetAtTop() && deltaY < 0 && currentPct.value > lowestPct.value) {
    preventDefaultIfCancelable(e)
    if (scrollEl.value) scrollEl.value.scrollTop = 0
    if (props.binarySnap) snapOneStop(deltaY)
    else applySheetDeltaPx(deltaY)
    lockWheelUntilIdle()
  }
}

let lastTouchY = null
let lastTouchX = null
let touchStartX = null
let touchStartY = null
let touchAxis = null
const touchLocked = ref(false)

const isResizing = computed(() => wheelLocked.value || touchLocked.value)

function handleTouchStart(e) {
  startDrag(e?.touches?.[0]?.clientX, e?.touches?.[0]?.clientY)
}

function startDrag(x, y) {
  lastTouchX = typeof x === 'number' ? x : null
  lastTouchY = typeof y === 'number' ? y : null
  touchStartX = lastTouchX
  touchStartY = lastTouchY
  touchAxis = null
  touchLocked.value = false
  steppedThisGesture = false
  beginGesture()
}

function handleTouchEnd() {
  if (touchLocked.value) settleAfterGesture()
  lastTouchY = null
  lastTouchX = null
  touchStartX = null
  touchStartY = null
  touchAxis = null
  touchLocked.value = false
}

function handleTouchMove(e) {
  moveDrag(e?.touches?.[0]?.clientX, e?.touches?.[0]?.clientY, e)
}

// Shared by touch and mouse drags. `e` is only used to stop the page from scrolling.
function moveDrag(x, y, e) {
  if (!props.snapOnFirstGesture) return

  if (typeof y !== 'number' || typeof lastTouchY !== 'number') return
  if (typeof x !== 'number' || typeof lastTouchX !== 'number') return

  if (touchAxis == null && typeof touchStartX === 'number' && typeof touchStartY === 'number') {
    const totalDx = x - touchStartX
    const totalDy = y - touchStartY
    const movedEnough = Math.abs(totalDx) > 6 || Math.abs(totalDy) > 6
    if (movedEnough) touchAxis = Math.abs(totalDx) > Math.abs(totalDy) ? 'x' : 'y'
  }

  // Let horizontal swipe gestures through (e.g. carousels in the sheet).
  if (touchAxis === 'x') {
    lastTouchX = x
    lastTouchY = y
    return
  }

  const deltaY = lastTouchY - y
  lastTouchX = x
  lastTouchY = y

  // Prevent touch chaining to the page when the sheet can't scroll.
  if (sheetAtTop() && isCollapsed.value && deltaY < 0) {
    preventDefaultIfCancelable(e)
    return
  }
  if (sheetAtBottom() && isExpanded.value && deltaY > 0) {
    preventDefaultIfCancelable(e)
    return
  }

  // If not expanded, treat this gesture as resizing; keep consuming moves.
  if (!isExpanded.value || touchLocked.value) {
    preventDefaultIfCancelable(e)
    if (scrollEl.value) scrollEl.value.scrollTop = 0
    if (props.binarySnap) snapOneStop(deltaY)
    else applySheetDeltaPx(deltaY)
    touchLocked.value = true
    return
  }

  // Fully expanded: at top, pulling down collapses smoothly.
  if (sheetAtTop() && deltaY < 0 && currentPct.value > lowestPct.value) {
    preventDefaultIfCancelable(e)
    if (scrollEl.value) scrollEl.value.scrollTop = 0
    if (props.binarySnap) snapOneStop(deltaY)
    else applySheetDeltaPx(deltaY)
    touchLocked.value = true
  }
}

// Mouse drag (desktop web): press anywhere on the sheet and drag, like a finger.
// Touch and pen keep using the touch events above.
let mouseDragging = false
let mouseDragMoved = false

function isInteractiveTarget(target) {
  return Boolean(target?.closest?.('input, textarea, select, [contenteditable="true"]'))
}

function handleMouseDown(e) {
  if (e.pointerType !== 'mouse' || e.button !== 0 || isInteractiveTarget(e.target)) return
  mouseDragging = true
  mouseDragMoved = false
  startDrag(e.clientX, e.clientY)
  window.addEventListener('pointermove', handleMouseMove)
  window.addEventListener('pointerup', handleMouseUp)
  window.addEventListener('pointercancel', handleMouseUp)
}

function handleMouseMove(e) {
  if (!mouseDragging) return
  moveDrag(e.clientX, e.clientY, e)
  if (touchLocked.value) {
    mouseDragMoved = true
    // No text selection while dragging the sheet.
    window.getSelection?.()?.removeAllRanges?.()
  }
}

function stopMouseListeners() {
  window.removeEventListener('pointermove', handleMouseMove)
  window.removeEventListener('pointerup', handleMouseUp)
  window.removeEventListener('pointercancel', handleMouseUp)
}

function handleMouseUp() {
  if (!mouseDragging) return
  mouseDragging = false
  stopMouseListeners()
  handleTouchEnd()
}

// A drag that resized the sheet must not also click the card it started on.
function handleClickCapture(e) {
  if (!mouseDragMoved) return
  mouseDragMoved = false
  e.stopPropagation()
  e.preventDefault()
}

function addGestureListeners() {
  const el = gestureEl.value || scrollEl.value
  if (!el?.addEventListener) return

  el.addEventListener('wheel', handleWheel, { passive: false })
  el.addEventListener('touchstart', handleTouchStart, { passive: true })
  el.addEventListener('touchmove', handleTouchMove, { passive: false })
  el.addEventListener('touchend', handleTouchEnd, { passive: true })
  el.addEventListener('touchcancel', handleTouchEnd, { passive: true })
  el.addEventListener('pointerdown', handleMouseDown)
  el.addEventListener('click', handleClickCapture, true)
}

function removeGestureListeners() {
  const el = gestureEl.value || scrollEl.value
  if (!el?.removeEventListener) return

  el.removeEventListener('wheel', handleWheel)
  el.removeEventListener('touchstart', handleTouchStart)
  el.removeEventListener('touchmove', handleTouchMove)
  el.removeEventListener('touchend', handleTouchEnd)
  el.removeEventListener('touchcancel', handleTouchEnd)
  el.removeEventListener('pointerdown', handleMouseDown)
  el.removeEventListener('click', handleClickCapture, true)
  stopMouseListeners()
}

function addViewportListeners() {
  updateContainerHeight()
  window.addEventListener('resize', updateContainerHeight)
  window.visualViewport?.addEventListener?.('resize', updateContainerHeight)
}

function removeViewportListeners() {
  window.removeEventListener('resize', updateContainerHeight)
  window.visualViewport?.removeEventListener?.('resize', updateContainerHeight)
}

onMounted(() => {
  ensureCssVarResolverEl()
  addGestureListeners()
  addViewportListeners()
})

onBeforeUnmount(() => {
  removeGestureListeners()
  removeViewportListeners()
  if (wheelUnlockTimer) window.clearTimeout(wheelUnlockTimer)

  clearExposedCssVars()

  if (cssVarResolverEl.value?.remove) cssVarResolverEl.value.remove()
  cssVarResolverEl.value = null
})
</script>

<style scoped>
.bottom-sheet {
  position: fixed;
  left: 0;
  right: 0;
  margin-left: auto;
  margin-right: auto;
  bottom: var(--bottom-sheet-bottom, 0px);
  width: min(var(--bottom-sheet-max-width, 1200px), 100vw);
  z-index: var(--bottom-sheet-z, 55);
  overflow: hidden;
  transition: height 120ms ease-out;
  /* Pass clicks through sheet padding; header/content stay interactive. */
  pointer-events: none;
}

.bottom-sheet__scroll {
  pointer-events: none;
}

.bottom-sheet__header,
.bottom-sheet__content {
  pointer-events: auto;
}

.bottom-sheet--resizing {
  transition: none;
  /* Mouse drags: no text selection or image dragging while resizing. */
  user-select: none;
  -webkit-user-select: none;
}


.bottom-sheet__handle {
  position: absolute;
}
.bottom-sheet__scroll {
  position: relative;
  height: 100%;
  overflow: hidden;
}

.bottom-sheet__content--locked {
  overflow: hidden;
}

.bottom-sheet__content::-webkit-scrollbar {
  display: none;
}

.bottom-sheet__header {
  flex: 0 0 auto;
  position: relative;
  z-index: 1000;
  min-width: 0;
  background: var(--color-surface-sheet);
}

.bottom-sheet__body {
  min-width: 0;
  height: 100%;
  position: relative;
  z-index: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;

  /* Create a local stacking context so header z-index is authoritative.
     Prevent content (e.g. carousels with z-index) from drawing over the header. */
  isolation: isolate;
}

.bottom-sheet__content {
  min-width: 0;
  min-height: 0;
  background: var(--color-surface-sheet);
  flex: 1 1 auto;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;

  /* Fill the safe-area with the sheet background (no visible gap),
     while keeping content out of the home indicator. */
  padding-bottom: var(--padding-bottom-record-options);
  border-top: 3px solid var(--color-surface-sheet);

  scrollbar-width: none;
  -ms-overflow-style: none;
}
</style>
