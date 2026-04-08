import type { ParseResult, RetryOptions } from '../types.ts'
import { SlimSchema } from './schema.ts'
import { applyMode } from './modes.ts'

export async function parseWithRetry<T = unknown>(
  input: string,
  schema: SlimSchema,
  options: RetryOptions,
): Promise<ParseResult<T>> {
  // First try: parse the original input
  let parsed: unknown
  try {
    parsed = JSON.parse(input)
  } catch {
    // If input isn't JSON, try to extract JSON from the response
    const jsonMatch = input.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      try {
        parsed = JSON.parse(jsonMatch[0])
      } catch {
        parsed = null
      }
    }
  }

  let result = applyMode<T>(parsed, schema, 'strict')
  if (result.ok) return result

  // Retry loop
  for (let i = 0; i < options.maxRetries; i++) {
    const prompt = buildRetryPrompt(input, result, schema, options)
    const response = await options.llm.complete(prompt)

    try {
      parsed = JSON.parse(response)
    } catch {
      const jsonMatch = response.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        try { parsed = JSON.parse(jsonMatch[0]) } catch { continue }
      } else {
        continue
      }
    }

    result = applyMode<T>(parsed, schema, 'strict')
    if (result.ok) return result
  }

  return result
}

function buildRetryPrompt<T>(
  originalInput: string,
  lastResult: ParseResult<T>,
  schema: SlimSchema,
  options: RetryOptions,
): string {
  const jsonSchema = SlimSchema.toJsonSchema(schema)

  if (options.strategy === 'regenerate') {
    return `Please provide a valid JSON response matching this schema:\n${JSON.stringify(jsonSchema, null, 2)}\n\nOriginal request context:\n${originalInput}`
  }

  // 'correct' strategy
  let prompt = `Your previous response had validation errors. Please fix them.\n\nExpected schema:\n${JSON.stringify(jsonSchema, null, 2)}\n`

  if (options.includeErrors && lastResult.errors) {
    prompt += `\nErrors found:\n${lastResult.errors.map(e => `- ${e.path}: ${e.message}`).join('\n')}\n`
  }

  prompt += `\nPlease respond with ONLY a valid JSON object.`
  return prompt
}
