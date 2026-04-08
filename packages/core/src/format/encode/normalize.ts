import type { JsonValue } from '../../types.ts'

export function normalizeValue(value: unknown): JsonValue {
  if (value === undefined) return null
  if (value === null) return null

  if (typeof value === 'number') {
    if (Number.isNaN(value) || !Number.isFinite(value)) return null
    if (Object.is(value, -0)) return 0
    return value
  }

  if (typeof value === 'string' || typeof value === 'boolean') return value

  if (value instanceof Date) return value.toISOString()

  if (Array.isArray(value)) {
    return value.map(item => normalizeValue(item))
  }

  if (typeof value === 'object') {
    const result: Record<string, JsonValue> = {}
    for (const [k, v] of Object.entries(value)) {
      result[k] = normalizeValue(v)
    }
    return result
  }

  return null
}
