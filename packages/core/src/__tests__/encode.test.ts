import { describe, expect, it } from 'vitest'
import { encodeToSlim, encodeToSlimLines } from '../format/encode/encoders.ts'

describe('encodeToSlim', () => {
  describe('primitives', () => {
    it('encodes null', () => {
      expect(encodeToSlim(null)).toBe('null')
    })
    it('encodes boolean', () => {
      expect(encodeToSlim(true)).toBe('true')
    })
    it('encodes number', () => {
      expect(encodeToSlim(42)).toBe('42')
    })
    it('encodes string', () => {
      expect(encodeToSlim('hello')).toBe('hello')
    })
    it('encodes string that looks like literal', () => {
      expect(encodeToSlim('null')).toBe('"null"')
    })
  })

  describe('objects', () => {
    it('encodes flat object', () => {
      const result = encodeToSlim({ name: 'Leo', age: 30 })
      expect(result).toBe('name: Leo\nage: 30')
    })

    it('encodes nested object', () => {
      const result = encodeToSlim({ user: { name: 'Leo', age: 30 } })
      expect(result).toBe('user:\n  name: Leo\n  age: 30')
    })

    it('encodes deeply nested object', () => {
      const result = encodeToSlim({ a: { b: { c: 1, d: 2 } } })
      expect(result).toBe('a:\n  b:\n    c: 1\n    d: 2')
    })
  })

  describe('simple arrays', () => {
    it('encodes array of primitives inline', () => {
      const result = encodeToSlim({ tags: ['a', 'b', 'c'] })
      expect(result).toBe('tags[3]: a, b, c')
    })

    it('encodes array of numbers', () => {
      const result = encodeToSlim({ nums: [1, 2, 3] })
      expect(result).toBe('nums[3]: 1, 2, 3')
    })
  })

  describe('tabular arrays', () => {
    it('encodes uniform object arrays as tabular', () => {
      const result = encodeToSlim({
        items: [
          { id: 1, name: 'Alpha', price: 100 },
          { id: 2, name: 'Beta', price: 200 },
        ],
      })
      expect(result).toBe(
        'items[2]{id,name,price}:\n'
        + '  - 1, Alpha, 100\n'
        + '  - 2, Beta, 200',
      )
    })

    it('handles tabular arrays with quoted values', () => {
      const result = encodeToSlim({
        items: [
          { name: 'Hello, World', value: 10 },
        ],
      })
      expect(result).toBe(
        'items[1]{name,value}:\n'
        + '  - "Hello, World", 10',
      )
    })
  })

  describe('directives', () => {
    it('prepends directives when provided', () => {
      const result = encodeToSlim(
        { name: 'Leo' },
        { directives: { context: { tenant: 'store_alpha' } } },
      )
      expect(result).toBe('@context tenant=store_alpha\n\nname: Leo')
    })

    it('prepends multiple directives', () => {
      const result = encodeToSlim(
        { name: 'Leo' },
        {
          directives: {
            context: { tenant: 'store_alpha' },
            budget: { tokens: 2000 },
          },
        },
      )
      expect(result).toBe('@context tenant=store_alpha\n@budget tokens=2000\n\nname: Leo')
    })
  })

  describe('key folding', () => {
    it('folds single-key chains when enabled', () => {
      const result = encodeToSlim(
        { sales: { today: { total: 1250000 } } },
        { keyFolding: 'safe' },
      )
      expect(result).toBe('sales.today.total: 1250000')
    })

    it('does not fold when disabled', () => {
      const result = encodeToSlim(
        { sales: { today: { total: 1250000 } } },
        { keyFolding: 'off' },
      )
      expect(result).toBe('sales:\n  today:\n    total: 1250000')
    })
  })

  describe('mixed complex data', () => {
    it('encodes business-domain data', () => {
      const data = {
        context: { task: 'Sales', location: 'Downtown' },
        catalog: [
          { id: 1, name: 'Burger', price: 8500 },
          { id: 2, name: 'Salad', price: 6200 },
        ],
        totals: { sales: 1250000, tickets: 87 },
      }
      const result = encodeToSlim(data)
      expect(result).toBe(
        'context:\n'
        + '  task: Sales\n'
        + '  location: Downtown\n'
        + 'catalog[2]{id,name,price}:\n'
        + '  - 1, Burger, 8500\n'
        + '  - 2, Salad, 6200\n'
        + 'totals:\n'
        + '  sales: 1250000\n'
        + '  tickets: 87',
      )
    })
  })
})

describe('encodeToSlimLines', () => {
  it('yields lines one at a time', () => {
    const lines = [...encodeToSlimLines({ a: 1, b: 2 })]
    expect(lines).toEqual(['a: 1', 'b: 2'])
  })

  it('yields directive lines first', () => {
    const lines = [...encodeToSlimLines({ a: 1 }, { directives: { context: { env: 'prod' } } })]
    expect(lines).toEqual(['@context env=prod', '', 'a: 1'])
  })
})
