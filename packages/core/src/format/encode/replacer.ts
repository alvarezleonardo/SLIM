import type { EncodeReplacer, JsonValue } from '../../types.ts'

export function applyReplacer(key: string, value: JsonValue, replacer?: EncodeReplacer): JsonValue | undefined {
  if (!replacer) return value
  return replacer(key, value)
}
