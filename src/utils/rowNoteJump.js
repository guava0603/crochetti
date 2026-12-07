// Read-only tables: a tap on a 備註 icon scrolls to that note in its part card's note list.

const TARGET_ATTR = 'data-row-note-target'
const FLASH_CLASS = 'row-note-list__item--flash'

export const rowNoteTargetAttrs = (id) => ({ [TARGET_ATTR]: String(id) })

/**
 * From the tapped icon, walk up to the nearest container that holds the note's list entry
 * (its own part card, even when several cards are on screen), scroll it into view and flash it.
 */
export function scrollToRowNote(fromEl, noteId) {
  if (!fromEl || !noteId) return false
  const selector = `[${TARGET_ATTR}="${CSS.escape(String(noteId))}"]`
  let scope = fromEl.parentElement
  let target = null
  while (scope && !(target = scope.querySelector(selector))) scope = scope.parentElement
  if (!target) return false

  target.scrollIntoView({ behavior: 'smooth', block: 'center' })
  target.classList.remove(FLASH_CLASS)
  void target.offsetWidth // restart the animation on repeated taps
  target.classList.add(FLASH_CLASS)
  setTimeout(() => target.classList.remove(FLASH_CLASS), 1600)
  return true
}
