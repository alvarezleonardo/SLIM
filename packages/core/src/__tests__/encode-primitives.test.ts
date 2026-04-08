import { describe, expect, it } from 'vitest'
import { encodePrimitive, encodeKey, encodeAndJoinPrimitives, formatArrayHeader } from '../format/encode/primitives.ts'
import { normalizeValue } from '../format/encode/normalize.ts'

describe('encodePrimitive', () => {
  it('encodes null', () => {
    expect(encodePrimitive(null, ',')).toBe('null')
  })
  it('encodes true/false', () => {
    expect(encodePrimitive(true, ',')).toBe('true')
    expect(encodePrimitive(false, ',')).toBe('false')
  })
  it('encodes integers', () => {
    expect(encodePrimitive(42, ',')).toBe('42')
  })
  it('encodes floats', () => {
    expect(encodePrimitive(3.14, ',')).toBe('3.14')
  })
  it('encodes simple strings unquoted', () => {
    expect(encodePrimitive('hello', ',')).toBe('hello')
  })
  it('quotes strings with commas', () => {
    expect(encodePrimitive('a, b', ',')).toBe('"a, b"')
  })
  it('quotes strings that look like literals', () => {
    expect(encodePrimitive('null', ',')).toBe('"null"')
    expect(encodePrimitive('true', ',')).toBe('"true"')
    expect(encodePrimitive('42', ',')).toBe('"42"')
  })
  it('quotes empty strings', () => {
    expect(encodePrimitive('', ',')).toBe('""')
  })
})

describe('encodeKey', () => {
  it('returns simple keys as-is', () => {
    expect(encodeKey('name')).toBe('name')
  })
  it('quotes keys with spaces', () => {
    expect(encodeKey('my key')).toBe('"my key"')
  })
  it('allows dotted keys', () => {
    expect(encodeKey('ventas.hoy')).toBe('ventas.hoy')
  })
})

describe('encodeAndJoinPrimitives', () => {
  it('joins with comma delimiter', () => {
    expect(encodeAndJoinPrimitives(['ana', 'luis', 'sam'], ',')).toBe('ana, luis, sam')
  })
  it('joins with tab delimiter', () => {
    expect(encodeAndJoinPrimitives([1, 2, 3], '\t')).toBe('1\t2\t3')
  })
  it('joins with pipe delimiter', () => {
    expect(encodeAndJoinPrimitives([true, null, 'hi'], '|')).toBe('true|null|hi')
  })
})

describe('formatArrayHeader', () => {
  it('formats simple array header', () => {
    expect(formatArrayHeader(3)).toBe('[3]')
  })
  it('formats tabular array header with fields', () => {
    expect(formatArrayHeader(2, ['id', 'name', 'price'])).toBe('[2]{id,name,price}')
  })
})

describe('normalizeValue', () => {
  it('passes through primitives', () => {
    expect(normalizeValue(42)).toBe(42)
    expect(normalizeValue('hello')).toBe('hello')
    expect(normalizeValue(null)).toBe(null)
    expect(normalizeValue(true)).toBe(true)
  })
  it('converts Date to ISO string', () => {
    const date = new Date('2026-04-06T12:00:00Z')
    expect(normalizeValue(date)).toBe('2026-04-06T12:00:00.000Z')
  })
  it('converts NaN to null', () => {
    expect(normalizeValue(NaN)).toBe(null)
  })
  it('converts Infinity to null', () => {
    expect(normalizeValue(Infinity)).toBe(null)
    expect(normalizeValue(-Infinity)).toBe(null)
  })
  it('converts -0 to 0', () => {
    expect(Object.is(normalizeValue(-0), 0)).toBe(true)
  })
  it('converts undefined to null', () => {
    expect(normalizeValue(undefined)).toBe(null)
  })
})
