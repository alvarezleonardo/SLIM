import { DIRECTIVE_PREFIX, DIRECTIVE_BUDGET } from '../../constants.ts'
import type { SlimDirectives } from '../../types.ts'
import type { ParsedDirective } from './types.ts'

export function parseDirectiveLine(line: string): ParsedDirective | null {
  if (!line.startsWith(DIRECTIVE_PREFIX)) return null

  const spaceIndex = line.indexOf(' ')
  if (spaceIndex === -1) return null

  const name = line.slice(1, spaceIndex)
  const rest = line.slice(spaceIndex + 1)

  const params: Record<string, string> = {}
  for (const pair of rest.split(' ')) {
    const eqIndex = pair.indexOf('=')
    if (eqIndex === -1) continue
    const key = pair.slice(0, eqIndex)
    const value = pair.slice(eqIndex + 1)
    params[key] = value
  }

  return { name, params }
}

export function parseAllDirectives(lines: string[]): SlimDirectives {
  const result: SlimDirectives = {}

  for (const line of lines) {
    const directive = parseDirectiveLine(line)
    if (!directive) continue

    switch (directive.name) {
      case 'context':
        result.context = directive.params
        break
      case DIRECTIVE_BUDGET:
        result.budget = { tokens: Number(directive.params['tokens']) }
        break
      case 'schema':
        result.schema = directive.params
        break
      case 'priority':
        result.priority = directive.params as Record<string, 'high' | 'medium' | 'low'>
        break
    }
  }

  return result
}
