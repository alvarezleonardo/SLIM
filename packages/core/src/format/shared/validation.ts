const UNSAFE_VALUE_CHARS = new Set([':', '"', '\\', '\n', '\r'])

export function isSafeUnquoted(value: string, delimiter: string): boolean {
  if (value === '' || value.startsWith(' ') || value.endsWith(' ') || value.startsWith('"')) {
    return false
  }
  for (const char of value) {
    if (char === delimiter || UNSAFE_VALUE_CHARS.has(char)) {
      return false
    }
  }
  return true
}

const UNSAFE_KEY_RE = /[\s:[\]{}",\\]/

export function isValidUnquotedKey(key: string): boolean {
  if (key === '') return false
  return !UNSAFE_KEY_RE.test(key)
}
