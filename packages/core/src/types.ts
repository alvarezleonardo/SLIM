// === JSON Value Types ===

export type JsonPrimitive = string | number | boolean | null
export type JsonObject = { [Key in string]: JsonValue } & { [Key in string]?: JsonValue | undefined }
export type JsonArray = JsonValue[] | readonly JsonValue[]
export type JsonValue = JsonPrimitive | JsonObject | JsonArray

// === Delimiter ===

export type Delimiter = ',' | '\t' | '|'

// === Directives ===

export interface SlimDirectives {
  context?: Record<string, string>
  budget?: { tokens: number }
  schema?: Record<string, string>
  priority?: Record<string, 'high' | 'medium' | 'low'>
}

// === Encode Options ===

export interface EncodeOptions {
  indent?: number
  delimiter?: Delimiter
  keyFolding?: 'off' | 'safe'
  flattenDepth?: number
  directives?: SlimDirectives
  replacer?: EncodeReplacer
}

export type EncodeReplacer = (key: string, value: JsonValue) => JsonValue | undefined

export interface ResolvedEncodeOptions {
  readonly indent: number
  readonly delimiter: Delimiter
  readonly keyFolding: 'off' | 'safe'
  readonly flattenDepth: number
  readonly directives?: SlimDirectives
  readonly replacer?: EncodeReplacer
}

// === Decode Options ===

export interface DecodeOptions {
  indent?: number
  strict?: boolean
  expandPaths?: 'off' | 'safe'
  parseDirectives?: boolean
}

export interface ResolvedDecodeOptions {
  readonly indent: number
  readonly strict: boolean
  readonly expandPaths: 'off' | 'safe'
  readonly parseDirectives: boolean
}

// === Decode Result ===

export interface DecodeResult {
  value: JsonValue
  directives: SlimDirectives
}

// === Stream Events ===

export type SlimStreamEvent =
  | { type: 'directive'; name: string; params: Record<string, string> }
  | { type: 'startObject' }
  | { type: 'endObject' }
  | { type: 'startArray'; length: number }
  | { type: 'endArray' }
  | { type: 'key'; key: string; wasQuoted?: boolean }
  | { type: 'primitive'; value: JsonPrimitive }

// === Template Types (Phase 2) ===

export type SlotType = 'data' | 'context' | 'input' | 'schema' | 'include'

export interface SlotNode {
  type: SlotType
  name: string
  params: Record<string, string>
}

export interface TemplateDirectives {
  template?: string
  model?: string
  budget?: number
}

export interface TemplateAST {
  directives: TemplateDirectives
  segments: TemplateSegment[]
}

export type TemplateSegment =
  | { type: 'text'; content: string }
  | { type: 'slot'; slot: SlotNode }

export interface RenderedSection {
  content: string
  tokenCount: number
  priority: 'high' | 'medium' | 'low'
  slotName?: string
  isTabular?: boolean
  rowCount?: number
}

export interface TruncationInfo {
  slotName: string
  reason: string
  removedTokens: number
}

export interface RenderedPrompt {
  text: string
  tokenCount: number
  truncated: TruncationInfo[]
  metadata: Record<string, string>
}

export interface RenderContext {
  tenant?: Record<string, string>
  data?: Record<string, unknown>
  input?: Record<string, string>
  schema?: Record<string, SchemaDefinition>
}

// === Parse Types (Phase 3) ===

export type ParseMode = 'strict' | 'coerce' | 'partial' | 'correct'

export type SchemaFieldType = 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object'

export interface SchemaFieldDefinition {
  type: SchemaFieldType
  required?: boolean
  optional?: boolean
  items?: SchemaFieldDefinition | { type: SchemaFieldType }
  properties?: SchemaDefinition
  maxItems?: number
  minItems?: number
  enum?: JsonPrimitive[]
  description?: string
}

export type SchemaDefinition = Record<string, SchemaFieldDefinition>

export interface ValidationError {
  path: string
  message: string
  expected?: string
  received?: string
}

export interface ParseResult<T = unknown> {
  ok: boolean
  data?: T
  errors?: ValidationError[]
  partial?: boolean
}

export interface LLMClient {
  complete(prompt: string): Promise<string>
}

export interface RetryOptions {
  llm: LLMClient
  maxRetries: number
  strategy: 'correct' | 'regenerate'
  includeErrors: boolean
}
