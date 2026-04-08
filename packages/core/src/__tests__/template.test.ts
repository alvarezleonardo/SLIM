import { describe, expect, it } from 'vitest'
import { parseTemplate } from '../template/parser.ts'
import { resolveSlot } from '../template/slots.ts'
import { applyBudget } from '../template/budget.ts'
import { SlimTemplate } from '../template/renderer.ts'
import type { RenderContext, RenderedSection } from '../types.ts'

describe('parseTemplate', () => {
  it('parses directives', () => {
    const ast = parseTemplate('@template test\n@model claude\n@budget tokens=2000\n\nHello')
    expect(ast.directives).toEqual({ template: 'test', model: 'claude', budget: 2000 })
  })

  it('parses text segments', () => {
    const ast = parseTemplate('Hello world')
    expect(ast.segments).toEqual([{ type: 'text', content: 'Hello world' }])
  })

  it('parses slots', () => {
    const ast = parseTemplate('Before {{data:sales | format=slim | priority=high}} After')
    expect(ast.segments).toHaveLength(3)
    expect(ast.segments[0]).toEqual({ type: 'text', content: 'Before ' })
    expect(ast.segments[1]).toEqual({
      type: 'slot',
      slot: { type: 'data', name: 'sales', params: { format: 'slim', priority: 'high' } }
    })
    expect(ast.segments[2]).toEqual({ type: 'text', content: ' After' })
  })

  it('parses slots without params', () => {
    const ast = parseTemplate('{{input:query}}')
    expect(ast.segments[0]).toEqual({
      type: 'slot',
      slot: { type: 'input', name: 'query', params: {} }
    })
  })
})

describe('resolveSlot', () => {
  const context: RenderContext = {
    tenant: { id: 'store_alpha', env: 'prod' },
    data: {
      sales: { total: 1250000, tickets: 87 },
      catalog: [
        { id: 1, name: 'Burger', price: 8500 },
        { id: 2, name: 'Salad', price: 6200 },
      ],
    },
    input: { query: 'Which was the most profitable product?' },
    schema: {
      output: {
        product: { type: 'string', required: true },
        amount: { type: 'number', required: true },
      },
    },
  }

  it('resolves data slots with SLIM encoding', () => {
    const result = resolveSlot({ type: 'data', name: 'sales', params: {} }, context)
    expect(result).toContain('total: 1250000')
    expect(result).toContain('tickets: 87')
  })

  it('resolves context/tenant slot', () => {
    const result = resolveSlot({ type: 'context', name: 'tenant', params: {} }, context)
    expect(result).toContain('id: store_alpha')
    expect(result).toContain('env: prod')
  })

  it('resolves input slots', () => {
    const result = resolveSlot({ type: 'input', name: 'query', params: {} }, context)
    expect(result).toBe('Which was the most profitable product?')
  })

  it('resolves schema slots', () => {
    const result = resolveSlot({ type: 'schema', name: 'output', params: {} }, context)
    expect(result).toContain('product')
    expect(result).toContain('string')
    expect(result).toContain('amount')
    expect(result).toContain('number')
  })

  it('returns empty for missing data', () => {
    expect(resolveSlot({ type: 'data', name: 'unknown', params: {} }, context)).toBe('')
  })
})

describe('applyBudget', () => {
  it('returns all sections if within budget', () => {
    const sections: RenderedSection[] = [
      { content: 'short', tokenCount: 2, priority: 'high' },
      { content: 'also short', tokenCount: 3, priority: 'medium' },
    ]
    const result = applyBudget(sections, 100)
    expect(result.truncated).toHaveLength(0)
  })

  it('truncates low priority sections first', () => {
    const sections: RenderedSection[] = [
      { content: 'important data', tokenCount: 0, priority: 'high', slotName: 'main' },
      { content: 'extra context that is long', tokenCount: 0, priority: 'low', slotName: 'extra' },
    ]
    const result = applyBudget(sections, 5)
    expect(result.truncated.length).toBeGreaterThan(0)
    expect(result.truncated[0]!.slotName).toBe('extra')
  })
})

describe('SlimTemplate', () => {
  it('renders a simple template', () => {
    const tpl = SlimTemplate.define(`
# Question
{{input:query}}
`)
    const result = tpl.render({
      input: { query: 'How much did we sell today?' },
    })
    expect(result.text).toContain('# Question')
    expect(result.text).toContain('How much did we sell today?')
  })

  it('renders with data slots encoded as SLIM', () => {
    const tpl = SlimTemplate.define(`
# Data
{{data:sales | priority=high}}

# Question
{{input:query}}
`)
    const result = tpl.render({
      data: { sales: { total: 1250000, tickets: 87 } },
      input: { query: 'Summary' },
    })
    expect(result.text).toContain('total: 1250000')
    expect(result.text).toContain('tickets: 87')
    expect(result.text).toContain('Summary')
  })

  it('includes metadata from directives', () => {
    const tpl = SlimTemplate.define(`@template analysis\n@model claude-sonnet\n\n# Hello`)
    const result = tpl.render({})
    expect(result.metadata).toEqual({ template: 'analysis', model: 'claude-sonnet' })
  })

  it('applies budget truncation', () => {
    const tpl = SlimTemplate.define(`@budget tokens=10\n\n# Title\n{{data:big | priority=low}}`)
    const result = tpl.render({
      data: { big: { a: 'x'.repeat(200), b: 'y'.repeat(200), c: 'z'.repeat(200) } },
    })
    expect(result.truncated.length).toBeGreaterThan(0)
  })

  it('renders business domain template', () => {
    const tpl = SlimTemplate.define(`
@template sales-analysis
@model claude-sonnet

# Role
You are a business analytics analyst.

# Store context
{{context:tenant}}

# Sales data
{{data:sales | priority=high}}

# Current catalog
{{data:catalog | priority=medium}}

# Question
{{input:query}}

# Expected response
{{schema:output}}
`)
    const result = tpl.render({
      tenant: { id: 'store_alpha', env: 'prod' },
      data: {
        sales: { total: 1250000, tickets: 87 },
        catalog: [
          { id: 1, name: 'Burger', price: 8500 },
          { id: 2, name: 'Salad', price: 6200 },
        ],
      },
      input: { query: 'Which was the most profitable product today?' },
      schema: {
        output: {
          product: { type: 'string', required: true },
          reason: { type: 'string', required: true },
        },
      },
    })

    expect(result.text).toContain('business analytics')
    expect(result.text).toContain('store_alpha')
    expect(result.text).toContain('total: 1250000')
    expect(result.text).toContain('Burger')
    expect(result.text).toContain('most profitable product')
    expect(result.text).toContain('product')
    expect(result.metadata.template).toBe('sales-analysis')
    expect(result.metadata.model).toBe('claude-sonnet')
  })
})
