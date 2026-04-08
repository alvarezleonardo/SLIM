import { describe, expect, it } from 'vitest'
import { SlimSchema } from '../parse/schema.ts'
import { validate } from '../parse/validator.ts'
import { coerceValue, coerceObject } from '../parse/coerce.ts'
import { applyMode } from '../parse/modes.ts'
import { parseWithRetry } from '../parse/retry.ts'
import type { LLMClient } from '../types.ts'

describe('SlimSchema', () => {
  it('defines a schema', () => {
    const schema = SlimSchema.define({
      name: { type: 'string', required: true },
      age: { type: 'number' },
    })
    expect(schema.definition.name.type).toBe('string')
    expect(schema.definition.name.required).toBe(true)
  })

  it('converts to JSON Schema', () => {
    const schema = SlimSchema.define({
      name: { type: 'string', required: true },
      tags: { type: 'array', items: { type: 'string' }, maxItems: 5 },
    })
    const json = SlimSchema.toJsonSchema(schema)
    expect(json).toEqual({
      type: 'object',
      properties: {
        name: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' }, maxItems: 5 },
      },
      required: ['name'],
    })
  })

  it('round-trips with JSON Schema', () => {
    const original = SlimSchema.define({
      name: { type: 'string', required: true },
      count: { type: 'integer' },
    })
    const json = SlimSchema.toJsonSchema(original)
    const restored = SlimSchema.fromJsonSchema(json)
    expect(restored.definition.name.type).toBe('string')
    expect(restored.definition.name.required).toBe(true)
    expect(restored.definition.count.type).toBe('integer')
  })
})

describe('validate', () => {
  const schema = SlimSchema.define({
    name: { type: 'string', required: true },
    age: { type: 'number', required: true },
    tags: { type: 'array', items: { type: 'string' }, maxItems: 3 },
  })

  it('passes valid data', () => {
    const result = validate({ name: 'Leo', age: 30, tags: ['dev'] }, schema)
    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('fails on missing required fields', () => {
    const result = validate({ name: 'Leo' }, schema)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.path === 'age')).toBe(true)
  })

  it('fails on wrong types', () => {
    const result = validate({ name: 123, age: 30 }, schema)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.path === 'name')).toBe(true)
  })

  it('fails on array maxItems', () => {
    const result = validate({ name: 'Leo', age: 30, tags: ['a', 'b', 'c', 'd'] }, schema)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.message.includes('maxItems'))).toBe(true)
  })

  it('validates nested objects', () => {
    const nested = SlimSchema.define({
      user: {
        type: 'object',
        properties: { name: { type: 'string', required: true } },
      },
    })
    const result = validate({ user: { name: 'Leo' } }, nested)
    expect(result.valid).toBe(true)
  })

  it('rejects non-objects', () => {
    const result = validate('not an object', schema)
    expect(result.valid).toBe(false)
  })
})

describe('coerceValue', () => {
  it('coerces string to number', () => {
    expect(coerceValue('42', 'number')).toEqual({ value: 42, coerced: true })
  })
  it('coerces string to integer', () => {
    expect(coerceValue('3.7', 'integer')).toEqual({ value: 4, coerced: true })
  })
  it('coerces to string', () => {
    expect(coerceValue(42, 'string')).toEqual({ value: '42', coerced: true })
  })
  it('coerces "true" to boolean', () => {
    expect(coerceValue('true', 'boolean')).toEqual({ value: true, coerced: true })
  })
  it('does not coerce matching types', () => {
    expect(coerceValue(42, 'number')).toEqual({ value: 42, coerced: false })
  })
})

describe('coerceObject', () => {
  it('coerces fields according to schema', () => {
    const data = { age: '30', active: 'true', name: 'Leo' }
    const result = coerceObject(data, {
      age: { type: 'number' },
      active: { type: 'boolean' },
      name: { type: 'string' },
    })
    expect(result).toEqual({ age: 30, active: true, name: 'Leo' })
  })
})

describe('applyMode', () => {
  const schema = SlimSchema.define({
    name: { type: 'string', required: true },
    age: { type: 'number', required: true },
  })

  it('strict mode rejects invalid data', () => {
    const result = applyMode({ name: 'Leo' }, schema, 'strict')
    expect(result.ok).toBe(false)
  })

  it('strict mode accepts valid data', () => {
    const result = applyMode({ name: 'Leo', age: 30 }, schema, 'strict')
    expect(result.ok).toBe(true)
    expect(result.data).toEqual({ name: 'Leo', age: 30 })
  })

  it('coerce mode converts types', () => {
    const result = applyMode({ name: 'Leo', age: '30' }, schema, 'coerce')
    expect(result.ok).toBe(true)
    expect(result.data).toEqual({ name: 'Leo', age: 30 })
  })

  it('partial mode accepts missing required fields', () => {
    const result = applyMode({ name: 'Leo' }, schema, 'partial')
    expect(result.data).toEqual({ name: 'Leo' })
    expect(result.partial).toBe(true)
  })
})

describe('parseWithRetry', () => {
  it('succeeds on first try with valid JSON', async () => {
    const schema = SlimSchema.define({
      answer: { type: 'string', required: true },
    })
    const mockLLM: LLMClient = { complete: async () => '' }
    const result = await parseWithRetry('{"answer": "hello"}', schema, {
      llm: mockLLM,
      maxRetries: 2,
      strategy: 'correct',
      includeErrors: true,
    })
    expect(result.ok).toBe(true)
    expect(result.data).toEqual({ answer: 'hello' })
  })

  it('retries on invalid JSON and succeeds', async () => {
    const schema = SlimSchema.define({
      answer: { type: 'string', required: true },
    })
    let callCount = 0
    const mockLLM: LLMClient = {
      complete: async () => {
        callCount++
        return '{"answer": "fixed"}'
      },
    }
    const result = await parseWithRetry('invalid json', schema, {
      llm: mockLLM,
      maxRetries: 2,
      strategy: 'correct',
      includeErrors: true,
    })
    expect(result.ok).toBe(true)
    expect(callCount).toBe(1)
  })

  it('extracts JSON from mixed text', async () => {
    const schema = SlimSchema.define({
      name: { type: 'string', required: true },
    })
    const mockLLM: LLMClient = { complete: async () => '' }
    const result = await parseWithRetry('Here is the answer: {"name": "Leo"} done!', schema, {
      llm: mockLLM,
      maxRetries: 0,
      strategy: 'correct',
      includeErrors: true,
    })
    expect(result.ok).toBe(true)
    expect(result.data).toEqual({ name: 'Leo' })
  })

  it('returns errors after exhausting retries', async () => {
    const schema = SlimSchema.define({
      answer: { type: 'number', required: true },
    })
    const mockLLM: LLMClient = {
      complete: async () => '{"answer": "still wrong"}',
    }
    const result = await parseWithRetry('{"answer": "wrong"}', schema, {
      llm: mockLLM,
      maxRetries: 1,
      strategy: 'correct',
      includeErrors: true,
    })
    expect(result.ok).toBe(false)
    expect(result.errors).toBeDefined()
  })
})
