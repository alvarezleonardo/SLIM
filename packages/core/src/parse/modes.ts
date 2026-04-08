import type { ParseMode, ParseResult, ValidationError } from '../types.ts'
import { SlimSchema } from './schema.ts'
import { validate } from './validator.ts'
import { coerceObject } from './coerce.ts'

export function applyMode<T = unknown>(raw: unknown, schema: SlimSchema, mode: ParseMode): ParseResult<T> {
  switch (mode) {
    case 'strict':
      return strictParse<T>(raw, schema)
    case 'coerce':
      return coerceParse<T>(raw, schema)
    case 'partial':
      return partialParse<T>(raw, schema)
    case 'correct':
      // 'correct' mode is just strict parse — the retry logic is in retry.ts
      return strictParse<T>(raw, schema)
  }
}

function strictParse<T>(raw: unknown, schema: SlimSchema): ParseResult<T> {
  const result = validate(raw, schema)
  if (result.valid) {
    return { ok: true, data: raw as T }
  }
  return { ok: false, errors: result.errors }
}

function coerceParse<T>(raw: unknown, schema: SlimSchema): ParseResult<T> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, errors: [{ path: '$', message: 'Expected object', expected: 'object', received: typeof raw }] }
  }

  const coerced = coerceObject(raw as Record<string, unknown>, schema.definition as Record<string, { type: string }>)
  const result = validate(coerced, schema)
  if (result.valid) {
    return { ok: true, data: coerced as T }
  }
  return { ok: false, errors: result.errors, data: coerced as T }
}

function partialParse<T>(raw: unknown, schema: SlimSchema): ParseResult<T> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, errors: [{ path: '$', message: 'Expected object', expected: 'object', received: typeof raw }], partial: true }
  }

  // Validate but don't fail on missing required fields
  const errors: ValidationError[] = []
  const obj = raw as Record<string, unknown>
  const missing: string[] = []

  for (const [key, field] of Object.entries(schema.definition)) {
    if (obj[key] === undefined && field.required) {
      missing.push(key)
      continue
    }
    if (obj[key] !== undefined) {
      const singleSchema = SlimSchema.define({ [key]: field })
      const result = validate({ [key]: obj[key] }, singleSchema)
      errors.push(...result.errors)
    }
  }

  const hasMissing = missing.length > 0
  return {
    ok: errors.length === 0,
    data: raw as T,
    errors: errors.length > 0 ? errors : undefined,
    partial: hasMissing,
  }
}
