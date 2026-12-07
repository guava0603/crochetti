// 備註: short notes placed inside a row of stitches.
//
// Stored on the row itself, next to its content: `row.note_list = [{ id, text, index }]`.
// `index` is how many top-level stitch nodes come before the note (0 = before the first,
// stitch_node_list.length = after the last). Several notes may share an index; they keep
// their list order. Notes are not stitches: they never change counts.
import { v4 as uuidv4 } from '@lukeed/uuid'
import { countWordsLike } from '@/utils/textCount'

export const ROW_NOTE_MAX_WORDS = 100

const toText = (v) => (typeof v === 'string' ? v.trim() : '')

export function isRowNoteTextValid(text) {
  const words = countWordsLike(text)
  return words > 0 && words <= ROW_NOTE_MAX_WORDS
}

/**
 * The notes of a list, cleaned: blank ones dropped, indices whole numbers inside
 * 0…nodeCount (when nodeCount is given).
 */
export function normalizeRowNotes(noteList, nodeCount = null) {
  const list = Array.isArray(noteList) ? noteList : []
  const max = Number.isInteger(nodeCount) && nodeCount >= 0 ? nodeCount : Infinity
  const out = []
  for (const raw of list) {
    const text = toText(raw?.text)
    if (!text) continue
    const n = Math.floor(Number(raw?.index))
    out.push({
      id: toText(raw?.id) || uuidv4(),
      text,
      index: Math.min(max, Math.max(0, Number.isFinite(n) ? n : 0))
    })
  }
  return out
}

/** The row's notes, clamped to its stitches. */
export function getRowNotes(row) {
  const nodes = row?.content?.stitch_node_list
  return normalizeRowNotes(row?.note_list, Array.isArray(nodes) ? nodes.length : null)
}

/** index → notes drawn at that spot (in list order). */
export function groupRowNotesByIndex(noteList, nodeCount = null) {
  const map = new Map()
  for (const note of normalizeRowNotes(noteList, nodeCount)) {
    if (!map.has(note.index)) map.set(note.index, [])
    map.get(note.index).push(note)
  }
  return map
}

/**
 * Every note of a part, numbered 1…n in table order (rows top to bottom, then left to right
 * inside a row). `rowIndex` is the row's number as shown in the table.
 */
export function listRowNotes(rowList) {
  const out = []
  for (const row of Array.isArray(rowList) ? rowList : []) {
    const notes = getRowNotes(row)
      .map((note, order) => ({ note, order }))
      .sort((a, b) => a.note.index - b.note.index || a.order - b.order)
    for (const { note } of notes) {
      out.push({ ...note, number: out.length + 1, rowIndex: row?.row_index ?? null })
    }
  }
  return out
}

/** note id → its number in the part. */
export function numberRowNotes(rowList) {
  return new Map(listRowNotes(rowList).map((n) => [n.id, n.number]))
}

// ---------------------------------------------------------------------------
// Keypad editing: while a row is edited, stitches are inserted and deleted around the
// notes. Each top-level node carries a temporary key, and each note remembers the key of
// the node right before it (null = row start). After any edit the note follows that node;
// if the node was deleted, it moves to the nearest earlier node that is still there.
// ---------------------------------------------------------------------------

const KEY = '__note_anchor'
let keySeq = 0

/** Give every top-level node without one a temporary key (mutates and returns the list). */
export function stampNodeKeys(list) {
  for (const node of Array.isArray(list) ? list : []) {
    if (node && typeof node === 'object' && !node[KEY]) node[KEY] = `k${++keySeq}`
  }
  return list
}

/** The list without the temporary keys (top level only, which is where they live). */
export function stripNodeKeys(list) {
  return (Array.isArray(list) ? list : []).map((node) => {
    if (!node || typeof node !== 'object' || !(KEY in node)) return node
    const { [KEY]: _drop, ...rest } = node
    return rest
  })
}

/** Notes with indices → notes anchored to the node before them. */
export function notesToAnchors(noteList, keyedList) {
  const list = Array.isArray(keyedList) ? keyedList : []
  return normalizeRowNotes(noteList, list.length).map(({ id, text, index }) => ({
    id,
    text,
    after: index > 0 ? list[index - 1]?.[KEY] ?? null : null
  }))
}

/** After an edit: notes whose node was removed move to the nearest earlier surviving node. */
export function remapAnchors(anchors, oldList, newList) {
  const alive = new Set((Array.isArray(newList) ? newList : []).map((n) => n?.[KEY]).filter(Boolean))
  const oldKeys = (Array.isArray(oldList) ? oldList : []).map((n) => n?.[KEY])
  return (Array.isArray(anchors) ? anchors : []).map((a) => {
    if (a.after === null || alive.has(a.after)) return a
    let i = oldKeys.indexOf(a.after) - 1
    while (i >= 0 && !alive.has(oldKeys[i])) i -= 1
    return { ...a, after: i >= 0 ? oldKeys[i] : null }
  })
}

/** Anchored notes → notes with indices for the (keyed) list. */
export function anchorsToNotes(anchors, keyedList) {
  const keys = (Array.isArray(keyedList) ? keyedList : []).map((n) => n?.[KEY])
  return (Array.isArray(anchors) ? anchors : []).map(({ id, text, after }) => {
    const at = after === null ? -1 : keys.indexOf(after)
    return { id, text, index: at + 1 }
  })
}

/** The key a new note gets when added at `caret` (top level). */
export function anchorForCaret(keyedList, caret) {
  const list = Array.isArray(keyedList) ? keyedList : []
  const n = Math.min(list.length, Math.max(0, Math.floor(Number(caret) || 0)))
  return n > 0 ? list[n - 1]?.[KEY] ?? null : null
}
