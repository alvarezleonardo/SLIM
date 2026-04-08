import { describe, expect, it } from 'vitest'
import { foldKeys, shouldFold } from '../format/encode/folding.ts'
import type { JsonObject } from '../types.ts'

describe('shouldFold', () => {
  it('returns true for single-key object with object value', () => {
    expect(shouldFold({ a: { b: 1 } })).toBe(true)
  })
  it('returns false for multi-key objects', () => {
    expect(shouldFold({ a: 1, b: 2 })).toBe(false)
  })
  it('returns false for non-object values', () => {
    expect(shouldFold({ a: 42 })).toBe(false)
  })
  it('returns false for arrays', () => {
    expect(shouldFold({ a: [1, 2] })).toBe(false)
  })
})

describe('foldKeys', () => {
  it('folds single-key chains into dotted paths', () => {
    const obj: JsonObject = { a: { b: { c: 42 } } }
    const result = foldKeys(obj, Infinity)
    expect(result).toEqual([{ path: 'a.b.c', value: 42 }])
  })

  it('respects flattenDepth limit', () => {
    const obj: JsonObject = { a: { b: { c: 42 } } }
    const result = foldKeys(obj, 1)
    expect(result).toEqual([{ path: 'a.b', value: { c: 42 } }])
  })

  it('stops folding at multi-key objects', () => {
    const obj: JsonObject = { a: { x: 1, y: 2 } }
    const result = foldKeys(obj, Infinity)
    expect(result).toEqual([{ path: 'a', value: { x: 1, y: 2 } }])
  })

  it('stops folding at arrays', () => {
    const obj: JsonObject = { a: { b: [1, 2, 3] } }
    const result = foldKeys(obj, Infinity)
    expect(result).toEqual([{ path: 'a.b', value: [1, 2, 3] }])
  })
})
