import { describe, it, expect } from 'vitest'
import { clearTablesOfImageParts } from './componentTableImage.js'

const rows = [{ row_index: 1, count: 1, content: { generate: 4, consume: 4, stitch_node_list: [] } }]
const part = (content) => ({ id: 'p', name: 'A', type: 0, content: { type: 0, row_list: rows, row_groups: [{ start: 1, end: 1 }], consume: 4, generate: 4, ...content } })

describe('clearTablesOfImageParts (以圖片替代 on save)', () => {
  it('empties the table of image parts and keeps the picture', () => {
    const [saved] = clearTablesOfImageParts([part({ use_image: true, image_url: 'https://x/y.png' })])
    expect(saved.content).toMatchObject({ row_list: [], row_groups: [], consume: 0, generate: 0, use_image: true, image_url: 'https://x/y.png', type: 0 })
    expect(saved.name).toBe('A')
  })

  it('leaves table parts alone', () => {
    const tablePart = part({ use_image: false })
    expect(clearTablesOfImageParts([tablePart])[0]).toBe(tablePart)
  })

  it('does not touch the form copy', () => {
    const imagePart = part({ use_image: true, image_url: 'u' })
    clearTablesOfImageParts([imagePart])
    expect(imagePart.content.row_list).toBe(rows)
  })
})
