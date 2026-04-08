import { describe, expect, it } from 'vitest'
import { getIndentLevel, scanLine } from '../format/decode/scanner.ts'
import { parseArrayHeader, parseDelimitedValues } from '../format/decode/parser.ts'

describe('getIndentLevel', () => {
  it('returns 0 for no indent', () => {
    expect(getIndentLevel('hello', 2)).toBe(0)
  })
  it('returns 1 for 2-space indent', () => {
    expect(getIndentLevel('  hello', 2)).toBe(1)
  })
  it('returns 2 for 4-space indent', () => {
    expect(getIndentLevel('    hello', 2)).toBe(2)
  })
})

describe('scanLine', () => {
  it('scans key: value pair', () => {
    const result = scanLine('name: Leo', 2)
    expect(result).toEqual({ type: 'keyValue', depth: 0, key: 'name', value: 'Leo' })
  })

  it('scans key with nested object (key only)', () => {
    const result = scanLine('user:', 2)
    expect(result).toEqual({ type: 'keyOnly', depth: 0, key: 'user' })
  })

  it('scans indented key: value', () => {
    const result = scanLine('  name: Leo', 2)
    expect(result).toEqual({ type: 'keyValue', depth: 1, key: 'name', value: 'Leo' })
  })

  it('scans array header with count and inline values', () => {
    const result = scanLine('tags[3]: a, b, c', 2)
    expect(result).toEqual({ type: 'arrayInline', depth: 0, key: 'tags', count: 3, fields: undefined, value: 'a, b, c' })
  })

  it('scans tabular array header', () => {
    const result = scanLine('items[2]{id,name,price}:', 2)
    expect(result).toEqual({ type: 'arrayHeader', depth: 0, key: 'items', count: 2, fields: ['id', 'name', 'price'] })
  })

  it('scans list marker with value', () => {
    const result = scanLine('  - hello', 2)
    expect(result).toEqual({ type: 'listItem', depth: 1, value: 'hello' })
  })

  it('scans list marker without value', () => {
    const result = scanLine('  -', 2)
    expect(result).toEqual({ type: 'listMarker', depth: 1 })
  })

  it('scans empty line', () => {
    const result = scanLine('', 2)
    expect(result).toEqual({ type: 'empty' })
  })

  it('scans directive line', () => {
    const result = scanLine('@context tenant=store_alpha', 2)
    expect(result).toEqual({ type: 'directive', raw: '@context tenant=store_alpha' })
  })
})

describe('parseArrayHeader', () => {
  it('parses [N]', () => {
    expect(parseArrayHeader('[3]')).toEqual({ count: 3, fields: undefined })
  })
  it('parses [N]{fields}', () => {
    expect(parseArrayHeader('[2]{id,name}')).toEqual({ count: 2, fields: ['id', 'name'] })
  })
  it('returns null for invalid', () => {
    expect(parseArrayHeader('hello')).toBeNull()
  })
})

describe('parseDelimitedValues', () => {
  it('splits comma-delimited values', () => {
    expect(parseDelimitedValues('a, b, c', ',')).toEqual(['a', 'b', 'c'])
  })
  it('handles quoted values with commas', () => {
    expect(parseDelimitedValues('"Hello, World", 10', ',')).toEqual(['Hello, World', '10'])
  })
  it('trims whitespace around values', () => {
    expect(parseDelimitedValues('  a ,  b  , c  ', ',')).toEqual(['a', 'b', 'c'])
  })
})
