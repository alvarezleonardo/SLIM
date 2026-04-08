import { describe, expect, it } from 'vitest'
import { decodeSlim } from '../format/decode/decoders.ts'

describe('decodeSlim', () => {
  describe('primitives', () => {
    it('decodes null', () => {
      expect(decodeSlim('null')).toEqual({ value: null, directives: {} })
    })
    it('decodes boolean', () => {
      expect(decodeSlim('true')).toEqual({ value: true, directives: {} })
    })
    it('decodes number', () => {
      expect(decodeSlim('42')).toEqual({ value: 42, directives: {} })
    })
    it('decodes string', () => {
      expect(decodeSlim('hello')).toEqual({ value: 'hello', directives: {} })
    })
    it('decodes quoted string', () => {
      expect(decodeSlim('"null"')).toEqual({ value: 'null', directives: {} })
    })
  })

  describe('objects', () => {
    it('decodes flat object', () => {
      const result = decodeSlim('name: Leo\nage: 30')
      expect(result.value).toEqual({ name: 'Leo', age: 30 })
    })
    it('decodes nested object', () => {
      const result = decodeSlim('user:\n  name: Leo\n  age: 30')
      expect(result.value).toEqual({ user: { name: 'Leo', age: 30 } })
    })
    it('decodes deeply nested object', () => {
      const result = decodeSlim('a:\n  b:\n    c: 1\n    d: 2')
      expect(result.value).toEqual({ a: { b: { c: 1, d: 2 } } })
    })
  })

  describe('simple arrays', () => {
    it('decodes inline array', () => {
      const result = decodeSlim('tags[3]: a, b, c')
      expect(result.value).toEqual({ tags: ['a', 'b', 'c'] })
    })
    it('decodes inline number array', () => {
      const result = decodeSlim('nums[3]: 1, 2, 3')
      expect(result.value).toEqual({ nums: [1, 2, 3] })
    })
  })

  describe('tabular arrays', () => {
    it('decodes tabular array', () => {
      const input = 'items[2]{id,name,price}:\n  - 1, Alpha, 100\n  - 2, Beta, 200'
      const result = decodeSlim(input)
      expect(result.value).toEqual({
        items: [
          { id: 1, name: 'Alpha', price: 100 },
          { id: 2, name: 'Beta', price: 200 },
        ],
      })
    })
    it('decodes tabular array with quoted values', () => {
      const input = 'items[1]{name,value}:\n  - "Hello, World", 10'
      const result = decodeSlim(input)
      expect(result.value).toEqual({
        items: [{ name: 'Hello, World', value: 10 }],
      })
    })
  })

  describe('directives', () => {
    it('parses directives from input', () => {
      const input = '@context tenant=store_alpha\n\nname: Leo'
      const result = decodeSlim(input)
      expect(result.directives).toEqual({ context: { tenant: 'store_alpha' } })
      expect(result.value).toEqual({ name: 'Leo' })
    })
    it('parses multiple directives', () => {
      const input = '@context tenant=store_alpha\n@budget tokens=2000\n\nname: Leo'
      const result = decodeSlim(input)
      expect(result.directives).toEqual({
        context: { tenant: 'store_alpha' },
        budget: { tokens: 2000 },
      })
    })
  })

  describe('path expansion', () => {
    it('expands dotted keys when enabled', () => {
      const input = 'sales.today.total: 1250000'
      const result = decodeSlim(input, { expandPaths: 'safe' })
      expect(result.value).toEqual({ sales: { today: { total: 1250000 } } })
    })
    it('keeps dotted keys flat when disabled', () => {
      const input = 'sales.today.total: 1250000'
      const result = decodeSlim(input, { expandPaths: 'off' })
      expect(result.value).toEqual({ 'sales.today.total': 1250000 })
    })
  })

  describe('complex data', () => {
    it('decodes business-domain data', () => {
      const input = [
        'context:',
        '  task: Sales',
        '  location: Downtown',
        'catalog[2]{id,name,price}:',
        '  - 1, Burger, 8500',
        '  - 2, Salad, 6200',
        'totals:',
        '  sales: 1250000',
        '  tickets: 87',
      ].join('\n')

      const result = decodeSlim(input)
      expect(result.value).toEqual({
        context: { task: 'Sales', location: 'Downtown' },
        catalog: [
          { id: 1, name: 'Burger', price: 8500 },
          { id: 2, name: 'Salad', price: 6200 },
        ],
        totals: { sales: 1250000, tickets: 87 },
      })
    })
  })
})
