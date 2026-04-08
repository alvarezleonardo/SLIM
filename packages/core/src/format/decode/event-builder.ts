import type { JsonPrimitive } from '../../types.ts'
import { parseLiteral } from '../shared/literal-utils.ts'
import { unescapeString } from '../shared/string-utils.ts'

export function parseValueString(raw: string): JsonPrimitive {
  const trimmed = raw.trim()

  // Quoted string
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return unescapeString(trimmed.slice(1, -1))
  }

  // Try literal (null, true, false, number)
  if (trimmed === 'null') return null
  const literal = parseLiteral(trimmed)
  if (literal !== undefined) return literal as JsonPrimitive

  // Plain string
  return trimmed
}
