// Shared range helpers

export const createSelection = (start = null, end = null) => ({ start, end })

export const isNoSelection = (range = null) => (!range || range.start === null || range.end === null)
export const isSingleSelection = (range) => (!isNoSelection(range) && range.start === range.end)
export const isRangeSelection = (range) => (!isNoSelection(range) && range.start !== range.end)
export const isFullSelection = (range, totalCount) => (!isNoSelection(range) && range.start === 0 && range.end === totalCount - 1)

export const isInSelection = (range, index) => {
  if (!range || range.start === null || range.end === null) return false
  const start = Math.min(range.start, range.end)
  const end = Math.max(range.start, range.end)
  return index >= start && index <= end
}
