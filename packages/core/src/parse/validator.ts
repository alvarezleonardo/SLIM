import type { SchemaDefinition, SchemaFieldDefinition, ValidationError } from '../types.ts'
import { SlimSchema } from './schema.ts'

export interface ValidationResult {
  valid: boolean
  errors: ValidationError[]
}

export function validate(data: unknown, schema: SlimSchema): ValidationResult {
  const errors: ValidationError[] = []
  validateObject(data, schema.definition, '', errors)
  return { valid: errors.length === 0, errors }
}

function validateObject(data: unknown, definition: SchemaDefinition, basePath: string, errors: ValidationError[]): void {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    errors.push({ path: basePath || '$', message: 'Expected object', expected: 'object', received: typeof data })
    return
  }

  const obj = data as Record<string, unknown>

  for (const [key, field] of Object.entries(definition)) {
    const path = basePath ? `${basePath}.${key}` : key
    const value = obj[key]

    if (value === undefined || value === null) {
      if (field.required) {
        errors.push({ path, message: `Missing required field "${key}"`, expected: field.type, received: 'undefined' })
      }
      continue
    }

    validateField(value, field, path, errors)
  }
}

function validateField(value: unknown, field: SchemaFieldDefinition, path: string, errors: ValidationError[]): void {
  // Type check
  if (!matchesType(value, field.type)) {
    errors.push({ path, message: `Expected ${field.type}`, expected: field.type, received: typeof value })
    return
  }

  // Enum check
  if (field.enum && !field.enum.includes(value as never)) {
    errors.push({ path, message: `Value not in enum`, expected: `one of: ${field.enum.join(', ')}`, received: String(value) })
  }

  // Array items
  if (field.type === 'array' && Array.isArray(value) && field.items) {
    if (field.maxItems !== undefined && value.length > field.maxItems) {
      errors.push({ path, message: `Array exceeds maxItems (${field.maxItems})`, expected: `<= ${field.maxItems}`, received: String(value.length) })
    }
    if (field.minItems !== undefined && value.length < field.minItems) {
      errors.push({ path, message: `Array below minItems (${field.minItems})`, expected: `>= ${field.minItems}`, received: String(value.length) })
    }
    for (let i = 0; i < value.length; i++) {
      validateField(value[i], field.items as SchemaFieldDefinition, `${path}[${i}]`, errors)
    }
  }

  // Nested object
  if (field.type === 'object' && field.properties) {
    validateObject(value, field.properties, path, errors)
  }
}

function matchesType(value: unknown, type: string): boolean {
  switch (type) {
    case 'string': return typeof value === 'string'
    case 'number': return typeof value === 'number'
    case 'integer': return typeof value === 'number' && Number.isInteger(value)
    case 'boolean': return typeof value === 'boolean'
    case 'array': return Array.isArray(value)
    case 'object': return typeof value === 'object' && value !== null && !Array.isArray(value)
    default: return true
  }
}
