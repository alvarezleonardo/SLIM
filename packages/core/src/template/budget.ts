import type { RenderedSection, TruncationInfo } from '../types.ts'

export type TokenCounter = (text: string) => number

// Default: approximate 1 token ≈ 4 characters
export function defaultTokenCounter(text: string): number {
  return Math.ceil(text.length / 4)
}

export interface BudgetResult {
  sections: RenderedSection[]
  truncated: TruncationInfo[]
  totalTokens: number
}

const PRIORITY_ORDER: Array<'low' | 'medium' | 'high'> = ['low', 'medium', 'high']

export function applyBudget(
  sections: RenderedSection[],
  budget: number,
  counter: TokenCounter = defaultTokenCounter,
): BudgetResult {
  // Calculate token counts
  const measured = sections.map(s => ({
    ...s,
    tokenCount: counter(s.content),
  }))

  let totalTokens = measured.reduce((sum, s) => sum + s.tokenCount, 0)

  if (totalTokens <= budget) {
    return { sections: measured, truncated: [], totalTokens }
  }

  const truncated: TruncationInfo[] = []
  const result = [...measured]

  // Truncate by priority: low first, then medium, then high
  for (const priority of PRIORITY_ORDER) {
    if (totalTokens <= budget) break

    for (let i = result.length - 1; i >= 0; i--) {
      if (totalTokens <= budget) break
      const section = result[i]!
      if (section.priority !== priority) continue

      // If tabular, try removing rows from the end
      if (section.isTabular && section.rowCount && section.rowCount > 1) {
        const lines = section.content.split('\n')
        while (totalTokens > budget && lines.length > 1) {
          const removed = lines.pop()!
          const removedTokens = counter(removed)
          totalTokens -= removedTokens
        }
        section.content = lines.join('\n')
        section.tokenCount = counter(section.content)
        truncated.push({
          slotName: section.slotName ?? `section-${i}`,
          reason: `Truncated rows (priority: ${priority})`,
          removedTokens: measured[i]!.tokenCount - section.tokenCount,
        })
      } else {
        // Remove entire section
        truncated.push({
          slotName: section.slotName ?? `section-${i}`,
          reason: `Removed (priority: ${priority}, over budget)`,
          removedTokens: section.tokenCount,
        })
        totalTokens -= section.tokenCount
        section.content = ''
        section.tokenCount = 0
      }
    }
  }

  return { sections: result, truncated, totalTokens }
}
