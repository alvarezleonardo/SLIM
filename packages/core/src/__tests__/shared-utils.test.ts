import { describe, expect, it } from 'vitest'
import { escapeString, unescapeString, quoteIfNeeded } from '../format/shared/string-utils.ts'
import { parseLiteral, isLiteral } from '../format/shared/literal-utils.ts'
import { isSafeUnquoted, isValidUnquotedKey } from '../format/shared/validation.ts'

describe('string-utils', () => {
  describe('escapeString', () => {
    it('escapes backslashes', () => {
      expect(escapeString('a\\b')).toBe('a\\\\b')
    })
    it('escapes double quotes', () => {
      expect(escapeString('say "hi"')).toBe('say \\"hi\\"')
    })
    it('escapes newlines and tabs', () => {
      expect(escapeString('a\nb\tc')).toBe('a\\nb\\tc')
    })
    it('passes through plain strings', () => {
      expect(escapeString('hello')).toBe('hello')
    })
  })

  describe('unescapeString', () => {
    it('unescapes backslashes', () => {
      expect(unescapeString('a\\\\b')).toBe('a\\b')
    })
    it('unescapes double quotes', () => {
      expect(unescapeString('say \\"hi\\"')).toBe('say "hi"')
    })
    it('unescapes newlines and tabs', () => {
      expect(unescapeString('a\\nb\\tc')).toBe('a\nb\tc')
    })
    it('round-trips with escapeString', () => {
      const original = 'line1\nline2\t"quoted"\\'
      expect(unescapeString(escapeString(original))).toBe(original)
    })
  })

  describe('quoteIfNeeded', () => {
    it('returns plain string if safe', () => {
      expect(quoteIfNeeded('hello', ',')).toBe('hello')
    })
    it('quotes strings with commas when comma delimiter', () => {
      expect(quoteIfNeeded('a, b', ',')).toBe('"a, b"')
    })
    it('quotes strings with colons', () => {
      expect(quoteIfNeeded('key: value', ',')).toBe('"key: value"')
    })
    it('quotes empty string', () => {
      expect(quoteIfNeeded('', ',')).toBe('""')
    })
  })
})

describe('literal-utils', () => {
  describe('parseLiteral', () => {
    it('parses null', () => {
      expect(parseLiteral('null')).toBe(null)
    })
    it('parses true', () => {
      expect(parseLiteral('true')).toBe(true)
    })
    it('parses false', () => {
      expect(parseLiteral('false')).toBe(false)
    })
    it('parses integers', () => {
      expect(parseLiteral('42')).toBe(42)
    })
    it('parses negative floats', () => {
      expect(parseLiteral('-3.14')).toBe(-3.14)
    })
    it('returns undefined for non-literals', () => {
      expect(parseLiteral('hello')).toBeUndefined()
    })
  })

  describe('isLiteral', () => {
    it('recognizes null/true/false', () => {
      expect(isLiteral('null')).toBe(true)
      expect(isLiteral('true')).toBe(true)
      expect(isLiteral('false')).toBe(true)
    })
    it('recognizes numbers', () => {
      expect(isLiteral('42')).toBe(true)
      expect(isLiteral('-3.14')).toBe(true)
    })
    it('rejects plain strings', () => {
      expect(isLiteral('hello')).toBe(false)
    })
  })
})

describe('validation', () => {
  describe('isSafeUnquoted', () => {
    it('allows simple strings', () => {
      expect(isSafeUnquoted('hello', ',')).toBe(true)
    })
    it('rejects strings with delimiter', () => {
      expect(isSafeUnquoted('a, b', ',')).toBe(false)
    })
    it('rejects strings with colon', () => {
      expect(isSafeUnquoted('a: b', ',')).toBe(false)
    })
    it('rejects empty strings', () => {
      expect(isSafeUnquoted('', ',')).toBe(false)
    })
    it('rejects strings starting with quote', () => {
      expect(isSafeUnquoted('"hello"', ',')).toBe(false)
    })
  })

  describe('isValidUnquotedKey', () => {
    it('allows simple keys', () => {
      expect(isValidUnquotedKey('name')).toBe(true)
    })
    it('allows dotted keys', () => {
      expect(isValidUnquotedKey('ventas.hoy')).toBe(true)
    })
    it('rejects keys with spaces', () => {
      expect(isValidUnquotedKey('my key')).toBe(false)
    })
    it('rejects keys with colons', () => {
      expect(isValidUnquotedKey('key:value')).toBe(false)
    })
  })
})
