import type { JsonObject, JsonValue } from '../../types.ts'

export function expandPaths(obj: JsonObject): JsonObject {
  const result: JsonObject = {}

  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue

    if (key.includes('.')) {
      const segments = key.split('.')
      let current = result
      for (let i = 0; i < segments.length - 1; i++) {
        const seg = segments[i]!
        if (!(seg in current) || typeof current[seg] !== 'object' || current[seg] === null || Array.isArray(current[seg])) {
          current[seg] = {}
        }
        current = current[seg] as JsonObject
      }
      current[segments[segments.length - 1]!] = value
    }
    else {
      result[key] = value
    }
  }

  return result
}
