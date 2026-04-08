import type { SchemaDefinition, SchemaFieldDefinition } from '../types.ts'

export class SlimSchema {
  readonly definition: SchemaDefinition

  private constructor(definition: SchemaDefinition) {
    this.definition = definition
  }

  static define(definition: SchemaDefinition): SlimSchema {
    return new SlimSchema(definition)
  }

  static toJsonSchema(schema: SlimSchema): Record<string, unknown> {
    const properties: Record<string, unknown> = {}
    const required: string[] = []

    for (const [key, field] of Object.entries(schema.definition)) {
      properties[key] = fieldToJsonSchema(field)
      if (field.required) required.push(key)
    }

    return {
      type: 'object',
      properties,
      ...(required.length > 0 ? { required } : {}),
    }
  }

  static fromJsonSchema(jsonSchema: Record<string, unknown>): SlimSchema {
    const props = (jsonSchema['properties'] ?? {}) as Record<string, Record<string, unknown>>
    const req = (jsonSchema['required'] ?? []) as string[]
    const definition: SchemaDefinition = {}

    for (const [key, prop] of Object.entries(props)) {
      definition[key] = jsonSchemaToField(prop, req.includes(key))
    }

    return new SlimSchema(definition)
  }
}

function fieldToJsonSchema(field: SchemaFieldDefinition): Record<string, unknown> {
  const result: Record<string, unknown> = { type: field.type === 'integer' ? 'integer' : field.type }
  if (field.description) result['description'] = field.description
  if (field.enum) result['enum'] = field.enum
  if (field.items) result['items'] = fieldToJsonSchema(field.items as SchemaFieldDefinition)
  if (field.properties) {
    const nested = SlimSchema.define(field.properties)
    const sub = SlimSchema.toJsonSchema(nested)
    result['properties'] = sub['properties']
    if (sub['required']) result['required'] = sub['required']
  }
  if (field.maxItems !== undefined) result['maxItems'] = field.maxItems
  if (field.minItems !== undefined) result['minItems'] = field.minItems
  return result
}

function jsonSchemaToField(prop: Record<string, unknown>, isRequired: boolean): SchemaFieldDefinition {
  const field: SchemaFieldDefinition = {
    type: (prop['type'] as string ?? 'string') as SchemaFieldDefinition['type'],
  }
  if (isRequired) field.required = true
  if (prop['description']) field.description = prop['description'] as string
  if (prop['enum']) field.enum = prop['enum'] as SchemaFieldDefinition['enum']
  if (prop['items']) field.items = jsonSchemaToField(prop['items'] as Record<string, unknown>, false)
  if (prop['properties']) {
    const sub = SlimSchema.fromJsonSchema({ properties: prop['properties'], required: prop['required'] })
    field.properties = sub.definition
  }
  if (prop['maxItems'] !== undefined) field.maxItems = prop['maxItems'] as number
  if (prop['minItems'] !== undefined) field.minItems = prop['minItems'] as number
  return field
}
