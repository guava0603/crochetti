// Firestore rejects `undefined` anywhere in written data ("Unsupported field value: undefined").
// Returns a copy without undefined object fields or array items. Only plain objects and arrays
// are walked; anything else (Timestamp, serverTimestamp() sentinels, Dates) is kept as is.

const isPlainObject = (value) => {
  if (!value || typeof value !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

export function stripUndefinedDeep(value) {
  if (Array.isArray(value)) {
    return value.filter((item) => item !== undefined).map(stripUndefinedDeep)
  }
  if (!isPlainObject(value)) return value
  const out = {}
  for (const [key, item] of Object.entries(value)) {
    if (item === undefined) continue
    out[key] = stripUndefinedDeep(item)
  }
  return out
}
