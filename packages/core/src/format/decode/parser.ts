import { unescapeString } from '../shared/string-utils.ts'

// ── Array header parsing ──────────────────────────────────────

export interface ArrayHeaderInfo {
  count: number
  fields: string[] | undefined
}

/**
 * Parses `[N]` or `[N]{field1,field2}` into count and optional fields.
 */
export function parseArrayHeader(header: string): ArrayHeaderInfo | null {
  const match = header.match(/^\[(\d+)\](?:\{([^}]*)\})?$/)
  if (!match) return null

  const count = Number(match[1])
  const fieldsRaw = match[2]
  const fields = fieldsRaw !== undefined ? fieldsRaw.split(',').map(f => f.trim()) : undefined

  return { count, fields }
}

// ── Delimited value parsing ───────────────────────────────────

/**
 * Splits a delimited string respecting quoted segments.
 */
export function parseDelimitedValues(input: string, delimiter: string): string[] {
  const values: string[] = []
  let current = ''
  let inQuote = false
  let i = 0

  while (i < input.length) {
    const ch = input[i]!

    if (inQuote) {
      if (ch === '\\' && i + 1 < input.length) {
        current += ch + input[i + 1]!
        i += 2
        continue
      }
      if (ch === '"') {
        inQuote = false
        i++
        continue
      }
      current += ch
      i++
      continue
    }

    if (ch === '"') {
      inQuote = true
      i++
      continue
    }

    if (ch === delimiter) {
      values.push(current.trim())
      current = ''
      i++
      // Skip space after comma
      if (delimiter === ',' && i < input.length && input[i] === ' ') {
        i++
      }
      continue
    }

    current += ch
    i++
  }

  values.push(current.trim())
  return values.map(v => unescapeString(v))
}
