import type { DecodeOptions, DecodeResult, EncodeOptions, JsonValue } from './types.ts'
import { encodeToSlim, encodeToSlimLines } from './format/encode/encoders.ts'
import { decodeSlim } from './format/decode/decoders.ts'

// === Encoding ===

export function encode(input: unknown, options?: EncodeOptions): string {
  return encodeToSlim(input, options)
}

export function encodeLines(input: unknown, options?: EncodeOptions): Iterable<string> {
  return encodeToSlimLines(input, options)
}

// === Decoding ===

export function decode(input: string, options?: DecodeOptions): JsonValue {
  return decodeSlim(input, options).value
}

export function decodeWithDirectives(input: string, options?: DecodeOptions): DecodeResult {
  return decodeSlim(input, options)
}

// === Templates ===

export { SlimTemplate } from './template/renderer.ts'

// === Parse ===

export { SlimSchema } from './parse/schema.ts'
export { applyMode as slimParse } from './parse/modes.ts'
export { parseWithRetry as slimParseWithRetry } from './parse/retry.ts'

// === Re-exports ===

export type {
  JsonPrimitive,
  JsonObject,
  JsonArray,
  JsonValue,
  Delimiter,
  SlimDirectives,
  EncodeOptions,
  DecodeOptions,
  DecodeResult,
  SlimStreamEvent,
  RenderedPrompt,
  RenderContext,
  TruncationInfo,
  SchemaDefinition,
  SchemaFieldDefinition,
  ParseMode,
  ParseResult,
  ValidationError,
  LLMClient,
  RetryOptions,
} from './types.ts'

export { DEFAULT_DELIMITER, DELIMITERS } from './constants.ts'
