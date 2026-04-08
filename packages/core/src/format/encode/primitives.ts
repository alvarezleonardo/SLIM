import type { JsonPrimitive } from '../../types.ts'
import { isLiteral } from '../shared/literal-utils.ts'
import { isSafeUnquoted, isValidUnquotedKey } from '../shared/validation.ts'
import { escapeString } from '../shared/string-utils.ts'

export function encodePrimitive(value: JsonPrimitive, delimiter: string): string {
  if (value === null) return 'null'
  if (typeof value === 'boolean') return String(value)
  if (typeof value === 'number') return String(value)

  // String — quote if it looks like a literal, is empty, or has unsafe chars
  if (value === '' || isLiteral(value) || !isSafeUnquoted(value, delimiter)) {
    return `"${escapeString(value)}"`
  }
  return value
}

export function encodeKey(key: string): string {
  if (key === '' || !isValidUnquotedKey(key)) {
    return `"${escapeString(key)}"`
  }
  return key
}

export function encodeAndJoinPrimitives(values: readonly JsonPrimitive[], delimiter: string): string {
  const separator = delimiter === ',' ? ', ' : delimiter
  return values.map(v => encodePrimitive(v, delimiter)).join(separator)
}

export function formatArrayHeader(length: number, fields?: string[]): string {
  let header = `[${length}]`
  if (fields && fields.length > 0) {
    header += `{${fields.join(',')}}`
  }
  return header
}
