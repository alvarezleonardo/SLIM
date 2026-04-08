import type { SlimDirectives } from '../../types.ts'

function emitPairs(pairs: Record<string, string | number>): string {
  return Object.entries(pairs)
    .map(([k, v]) => `${k}=${v}`)
    .join(' ')
}

export function emitDirectives(directives: SlimDirectives): string[] {
  const lines: string[] = []

  if (directives.context && Object.keys(directives.context).length > 0) {
    lines.push(`@context ${emitPairs(directives.context)}`)
  }

  if (directives.budget) {
    lines.push(`@budget tokens=${directives.budget.tokens}`)
  }

  if (directives.schema && Object.keys(directives.schema).length > 0) {
    lines.push(`@schema ${emitPairs(directives.schema)}`)
  }

  if (directives.priority && Object.keys(directives.priority).length > 0) {
    lines.push(`@priority ${emitPairs(directives.priority)}`)
  }

  return lines
}
