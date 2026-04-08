import type { Delimiter, DecodeOptions, EncodeOptions, ResolvedDecodeOptions, ResolvedEncodeOptions } from './types.ts'

// Delimiters
export const DELIMITERS = {
  comma: ',' as const,
  tab: '\t' as const,
  pipe: '|' as const,
} as const

export type DelimiterKey = keyof typeof DELIMITERS
export const DEFAULT_DELIMITER: Delimiter = DELIMITERS.comma
export const DEFAULT_INDENT: number = 2

// Structural characters
export const CHAR_COLON = ':'
export const CHAR_SPACE = ' '
export const CHAR_DOT = '.'
export const CHAR_DASH = '-'
export const CHAR_QUOTE = '"'
export const CHAR_BACKSLASH = '\\'
export const CHAR_NEWLINE = '\n'
export const CHAR_TAB = '\t'

// Brackets
export const CHAR_BRACKET_OPEN = '['
export const CHAR_BRACKET_CLOSE = ']'
export const CHAR_BRACE_OPEN = '{'
export const CHAR_BRACE_CLOSE = '}'

// Literals
export const LITERAL_NULL = 'null'
export const LITERAL_TRUE = 'true'
export const LITERAL_FALSE = 'false'

// Directive prefix
export const DIRECTIVE_PREFIX = '@'

// Directive names
export const DIRECTIVE_CONTEXT = 'context'
export const DIRECTIVE_BUDGET = 'budget'
export const DIRECTIVE_SCHEMA = 'schema'
export const DIRECTIVE_PRIORITY = 'priority'

// Array list marker
export const LIST_MARKER = '- '

// Resolve defaults
export function resolveEncodeOptions(options?: EncodeOptions): ResolvedEncodeOptions {
  return {
    indent: options?.indent ?? DEFAULT_INDENT,
    delimiter: options?.delimiter ?? DEFAULT_DELIMITER,
    keyFolding: options?.keyFolding ?? 'off',
    flattenDepth: options?.flattenDepth ?? Infinity,
    directives: options?.directives,
    replacer: options?.replacer,
  }
}

export function resolveDecodeOptions(options?: DecodeOptions): ResolvedDecodeOptions {
  return {
    indent: options?.indent ?? DEFAULT_INDENT,
    strict: options?.strict ?? true,
    expandPaths: options?.expandPaths ?? 'off',
    parseDirectives: options?.parseDirectives ?? true,
  }
}
