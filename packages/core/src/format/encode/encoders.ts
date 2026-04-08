import type { EncodeOptions, JsonArray, JsonObject, JsonPrimitive, JsonValue, ResolvedEncodeOptions } from '../../types.ts'
import { resolveEncodeOptions } from '../../constants.ts'
import { encodeAndJoinPrimitives, encodeKey, encodePrimitive, formatArrayHeader } from './primitives.ts'
import { normalizeValue } from './normalize.ts'
import { applyReplacer } from './replacer.ts'
import { foldKeys } from './folding.ts'
import { emitDirectives } from '../directives/emitter.ts'

export function encodeToSlim(input: unknown, options?: EncodeOptions): string {
  const lines = [...encodeToSlimLines(input, options)]
  return lines.join('\n')
}

export function* encodeToSlimLines(input: unknown, options?: EncodeOptions): Generator<string> {
  const resolved = resolveEncodeOptions(options)
  const normalized = normalizeValue(input)
  const value = applyReplacer('', normalized, resolved.replacer) ?? null

  // Emit directives first
  if (resolved.directives) {
    const directiveLines = emitDirectives(resolved.directives)
    if (directiveLines.length > 0) {
      for (const line of directiveLines) {
        yield line
      }
      yield '' // blank line separator
    }
  }

  yield* encodeValue(value, 0, resolved)
}

function* encodeValue(value: JsonValue, depth: number, options: ResolvedEncodeOptions): Generator<string> {
  if (value === null || typeof value !== 'object') {
    yield encodePrimitive(value as JsonPrimitive, options.delimiter)
    return
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const indent = ' '.repeat(depth * options.indent)
      if (item === null || typeof item !== 'object') {
        yield `${indent}- ${encodePrimitive(item as JsonPrimitive, options.delimiter)}`
      }
      else {
        yield `${indent}-`
        yield* encodeValue(item, depth + 1, options)
      }
    }
    return
  }

  // Object
  const obj = value as JsonObject

  if (options.keyFolding === 'safe') {
    const folded = foldKeys(obj, options.flattenDepth)
    for (const entry of folded) {
      yield* encodeKeyValue(entry.path, entry.value, depth, options)
    }
  }
  else {
    for (const [key, val] of Object.entries(obj)) {
      if (val === undefined) continue
      yield* encodeKeyValue(key, val, depth, options)
    }
  }
}

function* encodeKeyValue(key: string, value: JsonValue, depth: number, options: ResolvedEncodeOptions): Generator<string> {
  const indent = ' '.repeat(depth * options.indent)
  const encodedKey = encodeKey(key)

  // Primitive value
  if (value === null || typeof value !== 'object') {
    yield `${indent}${encodedKey}: ${encodePrimitive(value as JsonPrimitive, options.delimiter)}`
    return
  }

  // Array value
  if (Array.isArray(value)) {
    const arr = value as JsonArray

    if (arr.length === 0) {
      yield `${indent}${encodedKey}[0]:`
      return
    }

    // All primitives -> inline
    if (arr.every(item => item === null || typeof item !== 'object')) {
      yield `${indent}${encodedKey}${formatArrayHeader(arr.length)}: ${encodeAndJoinPrimitives(arr as JsonPrimitive[], options.delimiter)}`
      return
    }

    // Uniform objects with all-primitive values -> tabular
    const fields = getUniformFields(arr)
    if (fields) {
      yield `${indent}${encodedKey}${formatArrayHeader(arr.length, fields)}:`
      for (const item of arr) {
        const obj = item as JsonObject
        const values = fields.map(f => obj[f] ?? null) as JsonPrimitive[]
        yield `${indent}${' '.repeat(options.indent)}- ${encodeAndJoinPrimitives(values, options.delimiter)}`
      }
      return
    }

    // Mixed array — list markers
    yield `${indent}${encodedKey}[${arr.length}]:`
    for (const item of arr) {
      if (item === null || typeof item !== 'object') {
        yield `${indent}${' '.repeat(options.indent)}- ${encodePrimitive(item as JsonPrimitive, options.delimiter)}`
      }
      else {
        yield `${indent}${' '.repeat(options.indent)}-`
        yield* encodeValue(item, depth + 2, options)
      }
    }
    return
  }

  // Nested object
  yield `${indent}${encodedKey}:`
  yield* encodeValue(value, depth + 1, options)
}

function getUniformFields(arr: JsonArray): string[] | null {
  if (arr.length === 0) return null

  let fields: string[] | null = null

  for (const item of arr) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return null

    const keys = Object.keys(item)
    if (fields === null) {
      fields = keys
    }
    else {
      if (keys.length !== fields.length || !keys.every((k, i) => k === fields![i])) {
        return null
      }
    }

    for (const val of Object.values(item)) {
      if (typeof val === 'object' && val !== null) return null
    }
  }

  return fields
}
