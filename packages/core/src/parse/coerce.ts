export interface CoercionResult {
  value: unknown
  coerced: boolean
}

export function coerceValue(value: unknown, expectedType: string): CoercionResult {
  if (value === null || value === undefined) return { value, coerced: false }

  switch (expectedType) {
    case 'number':
    case 'integer': {
      if (typeof value === 'number') return { value, coerced: false }
      if (typeof value === 'string') {
        const num = Number(value)
        if (!Number.isNaN(num)) {
          if (expectedType === 'integer') return { value: Math.round(num), coerced: true }
          return { value: num, coerced: true }
        }
      }
      return { value, coerced: false }
    }
    case 'string': {
      if (typeof value === 'string') return { value, coerced: false }
      return { value: String(value), coerced: true }
    }
    case 'boolean': {
      if (typeof value === 'boolean') return { value, coerced: false }
      if (value === 'true' || value === 1) return { value: true, coerced: true }
      if (value === 'false' || value === 0) return { value: false, coerced: true }
      return { value, coerced: false }
    }
    default:
      return { value, coerced: false }
  }
}

export function coerceObject(data: Record<string, unknown>, definition: Record<string, { type: string }>): Record<string, unknown> {
  const result = { ...data }
  for (const [key, field] of Object.entries(definition)) {
    if (key in result) {
      const { value } = coerceValue(result[key], field.type)
      result[key] = value
    }
  }
  return result
}
