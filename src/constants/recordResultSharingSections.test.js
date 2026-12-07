import { describe, it, expect } from 'vitest'
import { loadStoredPrintSettings, normalizeSectionVisibility } from './recordResultSharingSections.js'

describe('result-sharing print defaults', () => {
  it('hides 照片 and 回饋心得 until turned on', () => {
    const { sectionVisibility } = loadStoredPrintSettings('rec-1', [])
    expect(sectionVisibility.extraImages).toBe(false)
    expect(sectionVisibility.extraNote).toBe(false)
    expect(sectionVisibility.projectTitle).toBe(true)
  })

  it('leaves the shared default (the in-app result page) showing them', () => {
    expect(normalizeSectionVisibility(null)).toMatchObject({ extraImages: true, extraNote: true })
  })
})
