import type { SlotNode, RenderContext, SchemaDefinition } from '../types.ts'
import { encodeToSlim } from '../format/encode/encoders.ts'

export function resolveSlot(slot: SlotNode, context: RenderContext): string {
  switch (slot.type) {
    case 'data': {
      const data = context.data?.[slot.name]
      if (data === undefined) return ''
      return encodeToSlim(data)
    }
    case 'context': {
      if (slot.name === 'tenant' && context.tenant) {
        return Object.entries(context.tenant)
          .map(([k, v]) => `${k}: ${v}`)
          .join('\n')
      }
      return context.tenant?.[slot.name] ?? ''
    }
    case 'input': {
      return context.input?.[slot.name] ?? ''
    }
    case 'schema': {
      const schema = context.schema?.[slot.name]
      if (!schema) return ''
      return formatSchemaForLLM(schema)
    }
    case 'include': {
      // Include is a placeholder — actual file loading is handled by SlimTemplate.load
      return `[include: ${slot.name}]`
    }
    default:
      return ''
  }
}

function formatSchemaForLLM(schema: SchemaDefinition): string {
  const lines: string[] = ['Respond with a JSON object with these fields:']
  for (const [key, def] of Object.entries(schema)) {
    const req = def.required ? ' (required)' : ' (optional)'
    let desc = `- ${key}: ${def.type}${req}`
    if (def.description) desc += ` — ${def.description}`
    if (def.properties) {
      desc += ` with fields: ${Object.keys(def.properties).join(', ')}`
    }
    if (def.items) {
      desc += ` of ${(def.items as { type?: string }).type ?? 'items'}`
    }
    if (def.maxItems) desc += ` (max ${def.maxItems})`
    lines.push(desc)
  }
  return lines.join('\n')
}
