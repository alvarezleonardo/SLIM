import type { TemplateAST, RenderContext, RenderedPrompt, RenderedSection, TruncationInfo } from '../types.ts'
import { parseTemplate } from './parser.ts'
import { resolveSlot } from './slots.ts'
import { applyBudget, defaultTokenCounter } from './budget.ts'
import type { TokenCounter } from './budget.ts'

export class SlimTemplate {
  private ast: TemplateAST
  private counter: TokenCounter

  private constructor(ast: TemplateAST, counter?: TokenCounter) {
    this.ast = ast
    this.counter = counter ?? defaultTokenCounter
  }

  static define(source: string, counter?: TokenCounter): SlimTemplate {
    const ast = parseTemplate(source)
    return new SlimTemplate(ast, counter)
  }

  static load(_name: string): SlimTemplate {
    // File-based loading — placeholder for now, templates loaded via define()
    throw new Error(`Template loading from files not yet implemented. Use SlimTemplate.define() instead.`)
  }

  render(context: RenderContext): RenderedPrompt {
    const sections: RenderedSection[] = []

    for (const segment of this.ast.segments) {
      if (segment.type === 'text') {
        const trimmed = segment.content
        if (trimmed.trim() === '') continue
        sections.push({
          content: trimmed,
          tokenCount: this.counter(trimmed),
          priority: 'high', // text sections are always high priority
        })
      } else {
        const resolved = resolveSlot(segment.slot, context)
        if (resolved === '') continue
        const priority = (segment.slot.params['priority'] as 'high' | 'medium' | 'low') ?? 'medium'
        const isTabular = resolved.includes('{') && resolved.includes('}:')
        const rowCount = isTabular ? resolved.split('\n').filter(l => l.trimStart().startsWith('-')).length : undefined
        sections.push({
          content: resolved,
          tokenCount: this.counter(resolved),
          priority,
          slotName: segment.slot.name,
          isTabular,
          rowCount,
        })
      }
    }

    // Apply budget if specified
    let truncated: TruncationInfo[] = []
    let finalSections = sections

    if (this.ast.directives.budget) {
      const result = applyBudget(sections, this.ast.directives.budget, this.counter)
      finalSections = result.sections
      truncated = result.truncated
    }

    const text = finalSections
      .map(s => s.content)
      .filter(c => c.trim() !== '')
      .join('\n\n')

    const tokenCount = this.counter(text)

    const metadata: Record<string, string> = {}
    if (this.ast.directives.template) metadata['template'] = this.ast.directives.template
    if (this.ast.directives.model) metadata['model'] = this.ast.directives.model

    return { text, tokenCount, truncated, metadata }
  }
}
