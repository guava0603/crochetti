import { describe, it, expect } from 'vitest'
import { areAllComponentsCompleted, getComponentIsCompleted, getComponentProgressPercent } from './recordProgressGenerate.js'

// Two rows of 4 stitches each.
const row = (i) => ({ row_index: i, count: 1, content: { generate: 4, consume: 4, stitch_node_list: [] } })
const component = (endAt, extra = {}) => ({
  content: { row_list: [row(1), row(2)], row_groups: [] },
  end_at: endAt,
  ...extra
})

describe('getComponentIsCompleted (hides 完成此部位)', () => {
  it('is false before the last stitch', () => {
    expect(getComponentIsCompleted(component(null))).toBe(false)
    expect(getComponentIsCompleted(component({ row_index: 2, crochet_count: 3 }))).toBe(false)
  })

  it('is true at the last stitch even without the finished flag', () => {
    expect(getComponentIsCompleted(component({ row_index: 2, crochet_count: 4 }))).toBe(true)
  })

  it('is true when flagged finished', () => {
    expect(getComponentIsCompleted(component(null, { is_completed: true }))).toBe(true)
  })
})

describe('以圖片替代 parts', () => {
  const imagePart = (extra = {}) => ({ ...component({ row_index: 2, crochet_count: 4 }), ...extra, content: { ...component(null).content, use_image: true, image_url: 'x' } })

  it('stay at 0% even if an old position is at the last stitch', () => {
    expect(getComponentIsCompleted(imagePart())).toBe(false)
    expect(getComponentProgressPercent(imagePart())).toBe(0)
  })

  it('reach 100% only when finished (完成此部位)', () => {
    expect(getComponentIsCompleted(imagePart({ is_completed: true }))).toBe(true)
    expect(getComponentProgressPercent(imagePart({ is_completed: true }))).toBe(100)
  })
})

describe('areAllComponentsCompleted (finishes the whole record)', () => {
  const done = component({ row_index: 2, crochet_count: 4 })
  const flagged = component(null, { is_completed: true })
  const halfway = component({ row_index: 1, crochet_count: 2 })

  it('is true once every part is flagged or on its last stitch', () => {
    expect(areAllComponentsCompleted([done, flagged])).toBe(true)
  })

  it('is false while any part is unfinished, or with no parts', () => {
    expect(areAllComponentsCompleted([done, halfway])).toBe(false)
    expect(areAllComponentsCompleted([])).toBe(false)
  })
})
