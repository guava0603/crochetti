import { describe, it, expect } from 'vitest'
import { ACHIEVEMENT_EVALUATORS } from './evaluators.js'

const DAY = 24 * 60 * 60 * 1000
const base = Date.UTC(2026, 10, 1)
const done = (projectId, dayOffset) => ({
  project_id: projectId,
  is_completed: true,
  completed_at: new Date(base + dayOffset * DAY).toISOString()
})

describe('special_5_projects_1_days (日新月異)', () => {
  const check = (records) => ACHIEVEMENT_EVALUATORS.special_5_projects_1_days({ records })

  it('counts 5 different designs finished within 5 days', () => {
    expect(check([done('a', 0), done('b', 1), done('c', 2), done('d', 3), done('e', 4.9)])).toBe(true)
  })

  it('does not count them when they span more than 5 days', () => {
    expect(check([done('a', 0), done('b', 1), done('c', 2), done('d', 3), done('e', 5.5)])).toBe(false)
  })

  it('needs 5 different designs, not 5 records', () => {
    expect(check([done('a', 0), done('a', 1), done('b', 2), done('c', 3), done('d', 4)])).toBe(false)
  })
})
