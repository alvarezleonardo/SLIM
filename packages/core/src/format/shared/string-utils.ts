const ESCAPE_MAP: Record<string, string> = {
  '\\': '\\\\',
  '"': '\\"',
  '\n': '\\n',
  '\r': '\\r',
  '\t': '\\t',
}

const UNESCAPE_MAP: Record<string, string> = {
  '\\': '\\',
  '"': '"',
  'n': '\n',
  'r': '\r',
  't': '\t',
}

export function escapeString(value: string): string {
  let result = ''
  for (const char of value) {
    result += ESCAPE_MAP[char] ?? char
  }
  return result
}

export function unescapeString(value: string): string {
  let result = ''
  let i = 0
  while (i < value.length) {
    if (value[i] === '\\' && i + 1 < value.length) {
      const next = value[i + 1]!
      result += UNESCAPE_MAP[next] ?? next
      i += 2
    }
    else {
      result += value[i]
      i++
    }
  }
  return result
}

export function quoteIfNeeded(value: string, delimiter: string): string {
  if (value === '' || value.includes(delimiter) || value.includes(':') || value.includes('"') || value.includes('\n') || value.includes('\\') || value.startsWith(' ') || value.endsWith(' ')) {
    return `"${escapeString(value)}"`
  }
  return value
}
