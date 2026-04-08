import type { DecodeOptions, DecodeResult, JsonObject, JsonValue, SlimDirectives, ResolvedDecodeOptions } from '../../types.ts'
import { resolveDecodeOptions } from '../../constants.ts'
import { scanLine } from './scanner.ts'
import { parseDelimitedValues } from './parser.ts'
import { parseValueString } from './event-builder.ts'
import { expandPaths } from './expand.ts'
import { validateArrayCount } from './validation.ts'
import { parseAllDirectives } from '../directives/parser.ts'

interface LineCursor {
  lines: string[]
  pos: number
}

export function decodeSlim(input: string, options?: DecodeOptions): DecodeResult {
  const resolved = resolveDecodeOptions(options)
  const lines = input.split('\n')

  // Extract directive lines
  const directiveLines: string[] = []
  let dataStart = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    if (line.startsWith('@')) {
      directiveLines.push(line)
      dataStart = i + 1
    }
    else if (line.trim() === '' && directiveLines.length > 0) {
      dataStart = i + 1
      break
    }
    else {
      break
    }
  }

  const directives: SlimDirectives = resolved.parseDirectives
    ? parseAllDirectives(directiveLines)
    : {}

  const dataLines = lines.slice(dataStart)

  // Remove trailing empty lines
  while (dataLines.length > 0 && dataLines[dataLines.length - 1]!.trim() === '') {
    dataLines.pop()
  }

  if (dataLines.length === 0) {
    return { value: null, directives }
  }

  // Single line cases
  if (dataLines.length === 1) {
    const scanned = scanLine(dataLines[0]!, resolved.indent)
    if (scanned.type === 'keyValue') {
      let obj: JsonObject = { [scanned.key]: parseValueString(scanned.value) }
      if (resolved.expandPaths === 'safe') obj = expandPaths(obj)
      return { value: obj, directives }
    }
    if (scanned.type === 'arrayInline') {
      const values = parseDelimitedValues(scanned.value, ',').map(v => parseValueString(v))
      if (resolved.strict) validateArrayCount(scanned.count, values.length, scanned.key)
      const obj: JsonObject = { [scanned.key]: values }
      return { value: obj, directives }
    }
    // Bare primitive
    const value = parseValueString(dataLines[0]!)
    return { value, directives }
  }

  // Multi-line: parse as object
  const cursor: LineCursor = { lines: dataLines, pos: 0 }
  let value: JsonValue = parseObject(cursor, 0, resolved)

  if (resolved.expandPaths === 'safe' && typeof value === 'object' && value !== null && !Array.isArray(value)) {
    value = expandPaths(value as JsonObject)
  }

  return { value, directives }
}

function parseObject(cursor: LineCursor, depth: number, options: ResolvedDecodeOptions): JsonObject {
  const result: JsonObject = {}

  while (cursor.pos < cursor.lines.length) {
    const line = cursor.lines[cursor.pos]!
    const scanned = scanLine(line, options.indent)

    // Skip empty lines
    if (scanned.type === 'empty') {
      cursor.pos++
      continue
    }

    // If we encounter a line at a lower depth, we've exited this object
    if ('depth' in scanned && scanned.depth < depth) {
      break
    }

    // key: value
    if (scanned.type === 'keyValue' && scanned.depth === depth) {
      result[scanned.key] = parseValueString(scanned.value)
      cursor.pos++
      continue
    }

    // key: (nested object)
    if (scanned.type === 'keyOnly' && scanned.depth === depth) {
      cursor.pos++
      result[scanned.key] = parseObject(cursor, depth + 1, options)
      continue
    }

    // Inline array: key[N]: v1, v2, v3
    if (scanned.type === 'arrayInline' && scanned.depth === depth) {
      if (scanned.fields && scanned.fields.length > 0) {
        // Single-row tabular inline
        const rawValues = parseDelimitedValues(scanned.value, ',')
        const row: JsonObject = {}
        for (let f = 0; f < scanned.fields.length; f++) {
          row[scanned.fields[f]!] = parseValueString(rawValues[f] ?? '')
        }
        if (options.strict) validateArrayCount(scanned.count, 1, scanned.key)
        result[scanned.key] = [row]
      }
      else {
        const values = parseDelimitedValues(scanned.value, ',').map(v => parseValueString(v))
        if (options.strict) validateArrayCount(scanned.count, values.length, scanned.key)
        result[scanned.key] = values
      }
      cursor.pos++
      continue
    }

    // Tabular array header: key[N]{fields}:
    if (scanned.type === 'arrayHeader' && scanned.depth === depth) {
      const { key, count, fields } = scanned
      cursor.pos++
      const items = parseArrayRows(cursor, depth + 1, fields, count, key, options)
      result[key] = items
      continue
    }

    // If we get here and the depth is at our level but type doesn't match,
    // or depth is greater (shouldn't happen at top level), break to avoid infinite loop
    cursor.pos++
  }

  return result
}

function parseArrayRows(
  cursor: LineCursor,
  depth: number,
  fields: string[],
  count: number,
  key: string,
  options: ResolvedDecodeOptions,
): JsonValue[] {
  const items: JsonValue[] = []

  while (cursor.pos < cursor.lines.length) {
    const line = cursor.lines[cursor.pos]!
    const scanned = scanLine(line, options.indent)

    // Skip empty lines
    if (scanned.type === 'empty') {
      cursor.pos++
      continue
    }

    // If depth is lower, we've exited the array
    if ('depth' in scanned && scanned.depth < depth) {
      break
    }

    // List item with fields → tabular row
    if (scanned.type === 'listItem' && scanned.depth === depth) {
      if (fields.length > 0) {
        const rawValues = parseDelimitedValues(scanned.value, ',')
        const row: JsonObject = {}
        for (let f = 0; f < fields.length; f++) {
          row[fields[f]!] = parseValueString(rawValues[f] ?? '')
        }
        items.push(row)
      }
      else {
        // Simple list item (no fields)
        items.push(parseValueString(scanned.value))
      }
      cursor.pos++
      continue
    }

    // List marker (bare `-`) — the item is a nested object on the next lines
    if (scanned.type === 'listMarker' && scanned.depth === depth) {
      cursor.pos++
      items.push(parseObject(cursor, depth + 1, options))
      continue
    }

    // Anything else at a different depth or unexpected type → stop
    break
  }

  if (options.strict) validateArrayCount(count, items.length, key)

  return items
}
