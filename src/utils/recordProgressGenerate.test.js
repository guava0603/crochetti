import { describe, it, expect } from 'vitest'
import { getComponentIsCompleted } from './recordProgressGenerate.js'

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
