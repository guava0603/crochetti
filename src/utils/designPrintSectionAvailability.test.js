import { describe, it, expect } from 'vitest'
import { getAvailableDesignPrintSections } from './designPrintSectionAvailability.js'

describe('輸出織圖 sections only for data the design has', () => {
  it('lists nothing for a design with no images, materials, notes…', () => {
    expect(getAvailableDesignPrintSections({ name: 'x', images: [], materials: { hook: [], yarn: [] }, component_list: [] })).toEqual([])
  })

  it('lists 圖片 only with images and 材料 only with materials', () => {
    expect(getAvailableDesignPrintSections({ images: [' https://a/b.png '] })).toEqual(['images'])
    expect(getAvailableDesignPrintSections({ materials: { hook: ['5mm'] } })).toEqual(['materials'])
    expect(getAvailableDesignPrintSections({ images: ['  '], materials: { hook: [' '] } })).toEqual([])
  })
})
