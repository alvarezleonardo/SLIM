import type { TemplateAST, TemplateSegment, TemplateDirectives, SlotType } from '../types.ts'

const SLOT_RE = /\{\{(\w+):(\w+)(?:\s*\|([^}]*))?\}\}/g
const DIRECTIVE_RE = /^@(\w+)\s+(.+)$/

export function parseTemplate(source: string): TemplateAST {
  const lines = source.split('\n')
  const directives: TemplateDirectives = {}
  const contentLines: string[] = []
  let inDirectives = true

  for (const line of lines) {
    const trimmed = line.trim()
    if (inDirectives && trimmed === '') {
      continue
    }
    if (inDirectives && trimmed.startsWith('@')) {
      const match = trimmed.match(DIRECTIVE_RE)
      if (match) {
        const [, name, value] = match
        switch (name) {
          case 'template': directives.template = value; break
          case 'model': directives.model = value; break
          case 'budget': {
            const tokensMatch = value!.match(/tokens=(\d+)/)
            if (tokensMatch) directives.budget = Number(tokensMatch[1])
            break
          }
        }
        continue
      }
    }
    inDirectives = false
    contentLines.push(line)
  }

  const content = contentLines.join('\n')
  const segments: TemplateSegment[] = []
  let lastIndex = 0

  // Reset regex
  SLOT_RE.lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = SLOT_RE.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: content.slice(lastIndex, match.index) })
    }

    const slotType = match[1] as SlotType
    const name = match[2]!
    const paramsStr = match[3]
    const params: Record<string, string> = {}

    if (paramsStr) {
      for (const part of paramsStr.split('|')) {
        const eqIdx = part.trim().indexOf('=')
        if (eqIdx !== -1) {
          params[part.trim().slice(0, eqIdx).trim()] = part.trim().slice(eqIdx + 1).trim()
        }
      }
    }

    segments.push({ type: 'slot', slot: { type: slotType, name, params } })
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < content.length) {
    segments.push({ type: 'text', content: content.slice(lastIndex) })
  }

  return { directives, segments }
}
