<template>
  <!-- 編織時數: work time from all records for 日 / 週 / 月 / 年. Hidden when this year has none. -->
  <section v-if="hasYearData" class="work-time">
    <div class="work-time__header">
      <h3 class="work-time__title">{{ t('workTime.title') }}</h3>
      <!-- Lit only while a current period is shown; on a past period, tap any unit to come back. -->
      <SelectionButtonGroup
        :model-value="selectedUnitKey"
        @update:model-value="selectUnit"
        class="work-time__units"
        :options="unitOptions"
        :aria-label="t('workTime.unitsAria')"
      />
    </div>

    <div class="work-time__summary">
      <span>{{ summaryText }}</span>
    </div>

    <!-- Grid: 刻度 labels | bars, then an empty cell | the x-axis labels.
         No time in this period: no 刻度 column at all, the bars take the full width. -->
    <div
      class="work-time__chart"
      :class="{ 'work-time__chart--no-axis': !hasAxis }"
      @pointerleave="activeIndex = null"
    >
      <div v-if="hasAxis" class="work-time__y-axis" aria-hidden="true">
        <!-- Invisible copies of the labels give the column the width of the longest one. -->
        <span class="work-time__y-sizer">
          <span v-for="tick in axis.ticks" :key="tick">{{ axisLabel(tick) }}</span>
        </span>
        <span
          v-for="tick in axis.ticks"
          :key="tick"
          class="work-time__y-label"
          :style="{ bottom: tickPosition(tick) }"
        >{{ axisLabel(tick) }}</span>
      </div>

      <div class="work-time__plot">
        <span
          v-for="tick in axis.ticks.slice(1)"
          :key="tick"
          class="work-time__gridline"
          :style="{ bottom: tickPosition(tick) }"
          aria-hidden="true"
        />
        <div class="work-time__bars" role="list">
          <div
            v-for="bar in stats.buckets"
            :key="bar.index"
            class="work-time__bar-slot"
            :class="{ 'is-active': bar.index === activeIndex, 'is-future': isFutureBar(bar) }"
            role="listitem"
            :aria-label="isFutureBar(bar) ? undefined : barText(bar)"
            @pointerenter="activeIndex = isFutureBar(bar) ? null : bar.index"
            @click="handleBarClick(bar)"
          >
            <div class="work-time__bar" :style="{ height: barHeight(bar) }" />
          </div>
        </div>
      </div>

      <span v-if="hasAxis" aria-hidden="true" />
      <div class="work-time__axis">
        <span
          v-for="bar in stats.buckets"
          :key="bar.index"
          class="work-time__tick"
        >{{ showTick(bar.index) ? tickLabel(bar.index) : '' }}</span>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import SelectionButtonGroup from '@/components/shared/selection/ButtonGroup.vue'
import {
  WORK_TIME_CHILD_UNIT,
  WORK_TIME_UNITS,
  formatAxisTick,
  formatWorkDuration,
  getWeekOfYear,
  getWorkTimeAxis,
  isCurrentPeriod,
  pickDefaultWorkTimeUnit,
  sumWorkTime
} from '@/utils/workTime'

defineOptions({ name: 'WorkTimeBox' })

const props = defineProps({
  // Record summaries; each has `work_slots: [{ start, end }]` (ms, end null while running).
  records: { type: Array, default: () => [] }
})

const { t, tm, locale } = useI18n({ useScope: 'global' })

// Ticks once a minute so a running session keeps adding up.
const now = ref(Date.now())
let timer = null
onMounted(() => { timer = setInterval(() => { now.value = Date.now() }, 60000) })
onBeforeUnmount(() => clearInterval(timer))

const slots = computed(() => (Array.isArray(props.records) ? props.records : [])
  .flatMap((r) => (Array.isArray(r?.work_slots) ? r.work_slots : [])))

const defaultUnit = computed(() => pickDefaultWorkTimeUnit(slots.value, now.value))
const hasYearData = computed(() => defaultUnit.value !== null)

// What is shown: a 日 / 週 / 月 / 年 period, either the current one (`anchor` null) or a
// past one opened by tapping a bar (`anchor` = a time inside it).
const unit = ref('day')
const anchor = ref(null)
const activeIndex = ref(null)

// Start on the smallest period with data; keep the user's choice after that.
const userPicked = ref(false)
watch(defaultUnit, (next) => {
  if (!userPicked.value && next) unit.value = next
}, { immediate: true })

const showPeriod = (nextUnit, nextAnchor) => {
  userPicked.value = true
  unit.value = nextUnit
  anchor.value = nextAnchor
  activeIndex.value = null
}

// A unit button is lit while its current period is shown (also when reached by tapping a bar).
const selectedUnitKey = computed(() => (
  isCurrentPeriod(unit.value, anchor.value ?? now.value, now.value) ? unit.value : ''
))
const selectUnit = (key) => showPeriod(key, null)

// Buttons read 年 月 週 日 → largest first; the default still picks the smallest unit with data.
const unitOptions = computed(() =>
  [...WORK_TIME_UNITS].reverse().map((key) => ({ key, label: t(`workTime.units.${key}`) }))
)

const anchorMs = computed(() => anchor.value ?? now.value)
const stats = computed(() => sumWorkTime(slots.value, unit.value, now.value, anchorMs.value))

const isFutureBar = (bar) => bar.start > now.value

// Tap a past (or the current) bar: open that month / day. Hours have nothing below them,
// so they just show their time. Future bars do nothing.
const handleBarClick = (bar) => {
  if (isFutureBar(bar)) {
    activeIndex.value = null
    return
  }
  const child = WORK_TIME_CHILD_UNIT[unit.value]
  if (child) showPeriod(child, bar.start)
  else activeIndex.value = bar.index
}

const durationText = (ms) => {
  const { value, unit: u } = formatWorkDuration(ms)
  return { value, unit: t(`workTime.durationUnits.${u}`) }
}

// 今天 / 1月2日 · 第33週 · 1月 · 本年; 已工作 for the current period, 共工作 for a past one.
const periodLabel = computed(() => {
  const date = new Date(anchorMs.value)
  const isCurrent = isCurrentPeriod(unit.value, anchorMs.value, now.value)
  const m = date.getMonth() + 1
  const monthName = date.toLocaleDateString(locale.value, { month: 'long' })
  if (unit.value === 'day') {
    return isCurrent ? t('workTime.period.today') : t('workTime.period.date', { m, d: date.getDate() })
  }
  if (unit.value === 'week') return t('workTime.period.week', { n: getWeekOfYear(anchorMs.value) })
  if (unit.value === 'month') return t('workTime.period.month', { m, monthName })
  return isCurrent ? t('workTime.period.thisYear') : t('workTime.period.year', { y: date.getFullYear() })
})

const summaryText = computed(() => {
  const isCurrent = isCurrentPeriod(unit.value, anchorMs.value, now.value)
  const key = isCurrent ? 'workTime.summaryCurrent' : 'workTime.summaryPast'
  return t(key, { period: periodLabel.value, ...durationText(stats.value.totalMs) })
})

// 刻度: round steps (e.g. 0 / 15分 / 30分 / 45分); the bars are scaled to the top tick.
const axis = computed(() => getWorkTimeAxis(Math.max(0, ...stats.value.buckets.map((b) => b.ms))))
const hasAxis = computed(() => axis.value.ticks.length > 0)
const tickPosition = (ms) => `${axis.value.maxMs > 0 ? (ms / axis.value.maxMs) * 100 : 0}%`
const axisLabel = (ms) => {
  if (ms === 0) return '0'
  const { value, unit } = formatAxisTick(ms)
  return t(`workTime.axisUnits.${unit}`, { n: value })
}

// Empty buckets keep a 2px stub so the baseline reads as a chart.
const barHeight = (bar) => (bar.ms > 0 && axis.value.maxMs > 0
  ? `max(3px, ${(bar.ms / axis.value.maxMs) * 100}%)`
  : '2px')

const tickLabel = (index) => {
  if (unit.value === 'day') return t('workTime.hourLabel', { n: index })
  if (unit.value === 'week') return tm('workTime.weekdays')?.[index] ?? ''
  if (unit.value === 'month') return t('workTime.dayLabel', { n: index + 1 })
  return t('workTime.monthLabel', { n: index + 1 })
}

// Sparse ticks where the buckets are many: every 6 hours, every 5th day.
const showTick = (index) => {
  if (unit.value === 'day') return index % 6 === 0
  if (unit.value === 'month') return index === 0 || (index + 1) % 5 === 0
  return true
}

const barText = (bar) => t('workTime.barValue', { label: tickLabel(bar.index), ...durationText(bar.ms) })
</script>

<style scoped>
.work-time {
  width: min(92vw, 560px);
  padding: 0.75rem 1rem;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(0, 0, 0, 0.07);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.work-time__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.work-time__title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 900;
  color: var(--color-font-dark);
}

.work-time__units :deep(.selection-button-group__btn) {
  padding: 0.2rem 0.6rem;
  font-size: 0.8rem;
}

.work-time__summary {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--color-font-dark);
}

.work-time__chart {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 0.4rem;
  row-gap: 0.25rem;
}

.work-time__chart--no-axis {
  grid-template-columns: minmax(0, 1fr);
}

/* 刻度 labels, each centered on its gridline. */
.work-time__y-axis {
  position: relative;
  height: 5rem;
}

.work-time__y-sizer {
  display: flex;
  flex-direction: column;
  height: 0;
  overflow: hidden;
  visibility: hidden;
}

.work-time__y-sizer,
.work-time__y-label {
  font-size: 0.6rem;
  line-height: 1;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.work-time__y-label {
  position: absolute;
  right: 0;
  transform: translateY(50%);
  color: var(--color-font-note);
}

.work-time__plot {
  position: relative;
  height: 5rem;
}

.work-time__gridline {
  position: absolute;
  left: 0;
  right: 0;
  height: 0;
  border-top: 1px dashed var(--color-border);
  pointer-events: none;
}

.work-time__bars,
.work-time__axis {
  display: flex;
  gap: 2px;
}

.work-time__bars {
  position: relative;
  height: 100%;
  align-items: flex-end;
  border-bottom: 1px solid var(--color-border);
}

/* The whole column is the tap target, not just the bar. */
.work-time__bar-slot {
  flex: 1;
  min-width: 0;
  height: 100%;
  display: flex;
  align-items: flex-end;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.work-time__bar {
  width: 100%;
  border-radius: 4px 4px 0 0;
  background: rgb(var(--color-icon-add-rgb) / 0.75);
  transition: height 0.25s ease;
}

.work-time__bar-slot.is-future {
  cursor: default;
}

.work-time__bar-slot.is-active .work-time__bar {
  background: rgb(var(--color-icon-add-rgb));
}

/* Each label is centered under its own bar, so a label wider than the bar spills evenly to both
   sides instead of running past the right edge (e.g. 30日 in a month). */
.work-time__tick {
  flex: 1;
  min-width: 0;
  display: flex;
  justify-content: center;
  overflow: visible;
  white-space: nowrap;
  font-size: 0.65rem;
  line-height: 1;
  color: var(--color-font-note);
}

@media (prefers-reduced-motion: reduce) {
  .work-time__bar {
    transition: none;
  }
}
</style>
