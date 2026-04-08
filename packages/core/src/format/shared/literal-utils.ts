const NUMBER_RE = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/

export function parseLiteral(value: string): string | number | boolean | null | undefined {
  if (value === 'null') return null
  if (value === 'true') return true
  if (value === 'false') return false
  if (NUMBER_RE.test(value)) return Number(value)
  return undefined
}

export function isLiteral(value: string): boolean {
  return parseLiteral(value) !== undefined || value === 'null'
}
