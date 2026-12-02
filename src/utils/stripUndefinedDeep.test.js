import { describe, it, expect } from 'vitest'
import { reactive } from 'vue'
import { serverTimestamp } from 'firebase/firestore'
import { stripUndefinedDeep } from './stripUndefinedDeep.js'

describe('stripUndefinedDeep', () => {
  it('drops undefined fields and array items at any depth', () => {
    expect(stripUndefinedDeep({
      a: 1,
      b: undefined,
      c: { d: undefined, e: [1, undefined, { f: undefined, g: null }] }
    })).toEqual({ a: 1, c: { e: [1, { g: null }] } })
  })

  it('reads through Vue reactive data (what the design step submits)', () => {
    const data = reactive({ self_defined_stitches: [{ stitch_id: 1, symbol_jp: undefined }] })
    const out = stripUndefinedDeep(data)
    expect(out).toEqual({ self_defined_stitches: [{ stitch_id: 1 }] })
    expect('symbol_jp' in out.self_defined_stitches[0]).toBe(false)
  })

  it('keeps Firestore sentinels and dates untouched', () => {
    const ts = serverTimestamp()
    const date = new Date(0)
    const out = stripUndefinedDeep({ created_at: ts, at: date })
    expect(out.created_at).toBe(ts)
    expect(out.at).toBe(date)
  })
})
