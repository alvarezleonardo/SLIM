import type { JsonObject, JsonValue } from '../../types.ts'

export interface FoldedEntry {
  path: string
  value: JsonValue
}

export function shouldFold(obj: JsonValue): boolean {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return false
  const keys = Object.keys(obj)
  if (keys.length !== 1) return false
  const value = obj[keys[0]!]
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function foldKeys(obj: JsonObject, maxDepth: number): FoldedEntry[] {
  const results: FoldedEntry[] = []

  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue
    const segments = [key]
    let current: JsonValue = value

    while (
      segments.length - 1 < maxDepth
      && typeof current === 'object'
      && current !== null
      && !Array.isArray(current)
    ) {
      const innerKeys = Object.keys(current)
      if (innerKeys.length !== 1) break
      segments.push(innerKeys[0]!)
      current = (current as JsonObject)[innerKeys[0]!]!
    }

    results.push({ path: segments.join('.'), value: current })
  }

  return results
}
