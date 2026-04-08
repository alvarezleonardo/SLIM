import { describe, expect, it } from 'vitest'
import { encode, decode } from '../index.ts'

describe('round-trip: encode → decode', () => {
  const cases = [
    { name: 'flat object', data: { name: 'Leo', age: 30, active: true } },
    { name: 'nested object', data: { user: { name: 'Leo', profile: { city: 'Buenos Aires' } } } },
    { name: 'primitive array', data: { tags: ['alpha', 'beta', 'gamma'] } },
    { name: 'number array', data: { scores: [100, 200, 300] } },
    {
      name: 'tabular array',
      data: {
        items: [
          { id: 1, name: 'Alpha', price: 100 },
          { id: 2, name: 'Beta', price: 200 },
          { id: 3, name: 'Gamma', price: 300 },
        ],
      },
    },
    { name: 'null values', data: { a: null, b: 'hello', c: null } },
    { name: 'boolean values', data: { yes: true, no: false } },
  ]

  for (const { name, data } of cases) {
    it(`round-trips ${name}`, () => {
      const encoded = encode(data)
      const decoded = decode(encoded)
      expect(decoded).toEqual(data)
    })
  }
})

describe('round-trip with key folding + expand', () => {
  it('folds on encode and expands on decode', () => {
    const data = { sales: { today: { total: 1250000, tickets: 87 } } }
    const encoded = encode(data, { keyFolding: 'safe' })
    expect(encoded).toContain('sales.today')
    const decoded = decode(encoded, { expandPaths: 'safe' })
    expect(decoded).toEqual(data)
  })
})

describe('business domain round-trip', () => {
  it('round-trips full business dataset', () => {
    const data = {
      store: { name: 'Store Alpha', type: 'Retail' },
      catalog: [
        { id: 1, name: 'Classic Burger', price: 8500, category: 'Main Items' },
        { id: 2, name: 'Caesar Salad', price: 6200, category: 'Salads' },
        { id: 3, name: 'Chocolate Cake', price: 4500, category: 'Desserts' },
      ],
      sales: {
        total: 1250000,
        tickets: 87,
        average: 14367.81,
      },
      top: [
        { product: 'Classic Burger', quantity: 34, amount: 289000 },
        { product: 'Deluxe Burger', quantity: 28, amount: 252000 },
      ],
    }

    const encoded = encode(data)
    const decoded = decode(encoded)
    expect(decoded).toEqual(data)
  })
})

describe('round-trip with directives', () => {
  it('preserves data through encode/decode with directives', () => {
    const data = { name: 'Leo', role: 'dev' }
    const encoded = encode(data, {
      directives: { context: { tenant: 'store_alpha', env: 'prod' } }
    })
    expect(encoded).toContain('@context')
    const decoded = decode(encoded)
    expect(decoded).toEqual(data)
  })
})
