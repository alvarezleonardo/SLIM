import { describe, expect, it } from 'vitest'
import { parseDirectiveLine, parseAllDirectives } from '../format/directives/parser.ts'
import { emitDirectives } from '../format/directives/emitter.ts'
import type { SlimDirectives } from '../types.ts'

describe('directive parser', () => {
  describe('parseDirectiveLine', () => {
    it('parses @context with key=value pairs', () => {
      const result = parseDirectiveLine('@context tenant=store_alpha env=prod')
      expect(result).toEqual({ name: 'context', params: { tenant: 'store_alpha', env: 'prod' } })
    })

    it('parses @budget with tokens', () => {
      const result = parseDirectiveLine('@budget tokens=2000')
      expect(result).toEqual({ name: 'budget', params: { tokens: '2000' } })
    })

    it('parses @schema with type hints', () => {
      const result = parseDirectiveLine('@schema sales.total=number sales.tickets=integer')
      expect(result).toEqual({ name: 'schema', params: { 'sales.total': 'number', 'sales.tickets': 'integer' } })
    })

    it('parses @priority', () => {
      const result = parseDirectiveLine('@priority high=sales medium=catalog low=history')
      expect(result).toEqual({ name: 'priority', params: { high: 'sales', medium: 'catalog', low: 'history' } })
    })

    it('returns null for non-directive lines', () => {
      expect(parseDirectiveLine('key: value')).toBeNull()
      expect(parseDirectiveLine('  indented')).toBeNull()
      expect(parseDirectiveLine('')).toBeNull()
    })
  })

  describe('parseAllDirectives', () => {
    it('parses multiple directive lines into SlimDirectives', () => {
      const lines = [
        '@context tenant=store_alpha env=prod',
        '@budget tokens=2000',
        '@priority high=sales medium=catalog',
      ]
      const result = parseAllDirectives(lines)
      expect(result).toEqual({
        context: { tenant: 'store_alpha', env: 'prod' },
        budget: { tokens: 2000 },
        priority: { high: 'sales', medium: 'catalog' },
      })
    })

    it('returns empty object for no directives', () => {
      expect(parseAllDirectives([])).toEqual({})
    })
  })
})

describe('directive emitter', () => {
  it('emits @context line', () => {
    const directives: SlimDirectives = { context: { tenant: 'store_alpha', env: 'prod' } }
    const lines = emitDirectives(directives)
    expect(lines).toEqual(['@context tenant=store_alpha env=prod'])
  })

  it('emits @budget line', () => {
    const directives: SlimDirectives = { budget: { tokens: 2000 } }
    const lines = emitDirectives(directives)
    expect(lines).toEqual(['@budget tokens=2000'])
  })

  it('emits multiple directives in order', () => {
    const directives: SlimDirectives = {
      context: { tenant: 'store_alpha' },
      budget: { tokens: 4000 },
      priority: { high: 'sales', low: 'history' },
    }
    const lines = emitDirectives(directives)
    expect(lines).toEqual([
      '@context tenant=store_alpha',
      '@budget tokens=4000',
      '@priority high=sales low=history',
    ])
  })

  it('returns empty array for no directives', () => {
    expect(emitDirectives({})).toEqual([])
  })

  it('round-trips with parser', () => {
    const original: SlimDirectives = {
      context: { tenant: 'store_alpha', env: 'prod' },
      budget: { tokens: 3000 },
      schema: { 'sales.total': 'number' },
      priority: { high: 'sales', medium: 'catalog' },
    }
    const emitted = emitDirectives(original)
    const parsed = parseAllDirectives(emitted)
    expect(parsed).toEqual(original)
  })
})
