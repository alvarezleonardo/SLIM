import {
  CHAR_BRACKET_CLOSE,
  CHAR_BRACKET_OPEN,
  CHAR_COLON,
  CHAR_QUOTE,
  DIRECTIVE_PREFIX,
  LIST_MARKER,
} from '../../constants.ts'
import { parseArrayHeader } from './parser.ts'

// ── Scanned-line discriminated union ──────────────────────────

export type ScannedLine =
  | { type: 'empty' }
  | { type: 'directive'; raw: string }
  | { type: 'keyValue'; depth: number; key: string; value: string }
  | { type: 'keyOnly'; depth: number; key: string }
  | { type: 'arrayInline'; depth: number; key: string; count: number; fields: string[] | undefined; value: string }
  | { type: 'arrayHeader'; depth: number; key: string; count: number; fields: string[] }
  | { type: 'listItem'; depth: number; value: string }
  | { type: 'listMarker'; depth: number }

// ── Helpers ───────────────────────────────────────────────────

export function getIndentLevel(line: string, indent: number): number {
  let spaces = 0
  while (spaces < line.length && line[spaces] === ' ') {
    spaces++
  }
  return Math.floor(spaces / indent)
}

// ── Main scanner ──────────────────────────────────────────────

export function scanLine(line: string, indent: number): ScannedLine {
  // Empty
  if (line.trim() === '') {
    return { type: 'empty' }
  }

  // Directive
  if (line.startsWith(DIRECTIVE_PREFIX)) {
    return { type: 'directive', raw: line }
  }

  // Depth
  const depth = getIndentLevel(line, indent)
  const trimmed = line.trimStart()

  // List marker (bare `-` or `- value`)
  if (trimmed === '-') {
    return { type: 'listMarker', depth }
  }
  if (trimmed.startsWith(LIST_MARKER)) {
    return { type: 'listItem', depth, value: trimmed.slice(LIST_MARKER.length) }
  }

  // Key-based lines: find key boundary (first `:` or `[`)
  let key: string
  let rest: string

  // Handle quoted keys
  if (trimmed.startsWith(CHAR_QUOTE)) {
    const closeQuote = trimmed.indexOf(CHAR_QUOTE, 1)
    if (closeQuote === -1) {
      // Malformed, treat the whole line as key-only
      return { type: 'keyOnly', depth, key: trimmed }
    }
    key = trimmed.slice(1, closeQuote)
    rest = trimmed.slice(closeQuote + 1)
  }
  else {
    // Find first `:` or `[`
    let colonIdx = -1
    let bracketIdx = -1
    for (let i = 0; i < trimmed.length; i++) {
      if (trimmed[i] === CHAR_COLON && colonIdx === -1) {
        colonIdx = i
        break
      }
      if (trimmed[i] === CHAR_BRACKET_OPEN && bracketIdx === -1) {
        bracketIdx = i
        break
      }
    }

    if (bracketIdx !== -1) {
      // Key is before the bracket
      key = trimmed.slice(0, bracketIdx)
      rest = trimmed.slice(bracketIdx)
    }
    else if (colonIdx !== -1) {
      key = trimmed.slice(0, colonIdx)
      rest = trimmed.slice(colonIdx)
    }
    else {
      // No colon or bracket found — treat as keyOnly
      return { type: 'keyOnly', depth, key: trimmed }
    }
  }

  // Now parse `rest` which starts with `[` or `:`
  if (rest.startsWith(CHAR_BRACKET_OPEN)) {
    // Find the end of the array header portion (up to and including `:`)
    const closeBracket = rest.indexOf(CHAR_BRACKET_CLOSE)
    if (closeBracket === -1) {
      return { type: 'keyOnly', depth, key }
    }

    // Check for {fields} after ]
    let headerEnd = closeBracket + 1
    if (rest[headerEnd] === '{') {
      const closeBrace = rest.indexOf('}', headerEnd)
      if (closeBrace !== -1) {
        headerEnd = closeBrace + 1
      }
    }

    const headerPart = rest.slice(0, headerEnd)
    const parsed = parseArrayHeader(headerPart)
    if (!parsed) {
      return { type: 'keyOnly', depth, key }
    }

    const afterHeader = rest.slice(headerEnd)

    // Expect `:` after header
    if (!afterHeader.startsWith(CHAR_COLON)) {
      return { type: 'keyOnly', depth, key }
    }

    const afterColon = afterHeader.slice(1).trim()

    if (afterColon === '') {
      // Tabular array header (rows follow)
      if (parsed.fields) {
        return { type: 'arrayHeader', depth, key, count: parsed.count, fields: parsed.fields }
      }
      // [N]: with nothing after — treat as arrayHeader with no fields
      return { type: 'arrayHeader', depth, key, count: parsed.count, fields: [] }
    }

    // Inline array values
    return { type: 'arrayInline', depth, key, count: parsed.count, fields: parsed.fields, value: afterColon }
  }

  // rest starts with `:`
  if (rest.startsWith(CHAR_COLON)) {
    const afterColon = rest.slice(1)
    if (afterColon === '') {
      return { type: 'keyOnly', depth, key }
    }
    // Value after `: `
    const value = afterColon.trimStart()
    if (value === '') {
      return { type: 'keyOnly', depth, key }
    }
    return { type: 'keyValue', depth, key, value }
  }

  return { type: 'keyOnly', depth, key }
}
