import { describe, it, expect } from 'vitest'
import {
  ROW_NOTE_MAX_WORDS,
  anchorForCaret,
  anchorsToNotes,
  getRowNotes,
  groupRowNotesByIndex,
  isRowNoteTextValid,
  listRowNotes,
  numberRowNotes,
  normalizeRowNotes,
  notesToAnchors,
  remapAnchors,
  stampNodeKeys,
  stripNodeKeys
} from './rowNotes.js'

const node = (id) => ({ type: 'stitch', stitch_id: id, count: 1 })
const clone = (v) => JSON.parse(JSON.stringify(v))

describe('row notes', () => {
  it('drops blank notes and clamps indices to the row', () => {
    const notes = normalizeRowNotes([
      { id: 'a', text: '  換色 ', index: 9 },
      { id: 'b', text: '   ', index: 1 },
      { id: 'c', text: 'x', index: -2 }
    ], 3)
    expect(notes).toEqual([
      { id: 'a', text: '換色', index: 3 },
      { id: 'c', text: 'x', index: 0 }
    ])
  })

  it('reads a row and groups notes by spot', () => {
    const row = { content: { stitch_node_list: [node(4), node(4)] }, note_list: [{ id: 'a', text: 'A', index: 1 }, { id: 'b', text: 'B', index: 1 }] }
    expect(getRowNotes(row).map((n) => n.index)).toEqual([1, 1])
    expect(groupRowNotesByIndex(row.note_list, 2).get(1).map((n) => n.id)).toEqual(['a', 'b'])
  })

  it('limits the text to 100 words (CJK characters count one each)', () => {
    expect(isRowNoteTextValid('')).toBe(false)
    expect(isRowNoteTextValid('字'.repeat(ROW_NOTE_MAX_WORDS))).toBe(true)
    expect(isRowNoteTextValid('字'.repeat(ROW_NOTE_MAX_WORDS + 1))).toBe(false)
  })
})

describe('keypad anchors', () => {
  const setup = (count, notes) => {
    const list = stampNodeKeys(Array.from({ length: count }, (_, i) => node(i)))
    return { list, anchors: notesToAnchors(notes, list) }
  }

  it('a stitch typed at the note goes after it; notes further on shift', () => {
    const { list, anchors } = setup(2, [{ id: 'a', text: 'A', index: 1 }, { id: 'b', text: 'B', index: 2 }])
    const next = clone(list)
    next.splice(1, 0, node(9)) // insert at caret 1
    stampNodeKeys(next)
    expect(anchorsToNotes(remapAnchors(anchors, list, next), next).map((n) => n.index)).toEqual([1, 3])
  })

  it('deleting the stitch before a note moves the note back', () => {
    const { list, anchors } = setup(3, [{ id: 'a', text: 'A', index: 2 }])
    const next = clone(list)
    next.splice(1, 1) // backspace at caret 2
    const notes = anchorsToNotes(remapAnchors(anchors, list, next), next)
    expect(notes[0].index).toBe(1)
  })

  it('deleting every stitch before a note moves it to the row start', () => {
    const { list, anchors } = setup(1, [{ id: 'a', text: 'A', index: 1 }])
    const notes = anchorsToNotes(remapAnchors(anchors, list, []), [])
    expect(notes[0].index).toBe(0)
  })

  it('a new note sits at the caret, and keys are stripped before saving', () => {
    const { list } = setup(3, [])
    const after = anchorForCaret(list, 2)
    expect(anchorsToNotes([{ id: 'n', text: 'N', after }], list)[0].index).toBe(2)
    expect(anchorForCaret(list, 0)).toBe(null)
    expect(Object.keys(stripNodeKeys(list)[0])).toEqual(['type', 'stitch_id', 'count'])
  })
})

describe('numbering notes in a part', () => {
  const r = (rowIndex, n, notes) => ({ row_index: rowIndex, content: { stitch_node_list: Array.from({ length: n }, (_, i) => node(i)) }, note_list: notes })

  it('numbers 1…n row by row, left to right inside a row', () => {
    const rows = [
      r(1, 3, [{ id: 'late', text: 'B', index: 3 }, { id: 'early', text: 'A', index: 1 }]),
      r(2, 2, []),
      r(3, 2, [{ id: 'c', text: 'C', index: 0 }])
    ]
    expect(listRowNotes(rows).map((n) => [n.id, n.number, n.rowIndex])).toEqual([
      ['early', 1, 1],
      ['late', 2, 1],
      ['c', 3, 3]
    ])
    expect(numberRowNotes(rows).get('c')).toBe(3)
  })
})
