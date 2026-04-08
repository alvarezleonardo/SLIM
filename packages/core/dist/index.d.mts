//#region src/types.d.ts
type JsonPrimitive = string | number | boolean | null;
type JsonObject = { [Key in string]: JsonValue } & { [Key in string]?: JsonValue | undefined };
type JsonArray = JsonValue[] | readonly JsonValue[];
type JsonValue = JsonPrimitive | JsonObject | JsonArray;
type Delimiter = "," | "	" | "|";
interface KodaDirectives {
  context?: Record<string, string>;
  budget?: {
    tokens: number;
  };
  schema?: Record<string, string>;
  priority?: Record<string, "high" | "medium" | "low">;
}
interface EncodeOptions {
  indent?: number;
  delimiter?: Delimiter;
  keyFolding?: "off" | "safe";
  flattenDepth?: number;
  directives?: KodaDirectives;
  replacer?: EncodeReplacer;
}
type EncodeReplacer = (key: string, value: JsonValue) => JsonValue | undefined;
interface DecodeOptions {
  indent?: number;
  strict?: boolean;
  expandPaths?: "off" | "safe";
  parseDirectives?: boolean;
}
interface DecodeResult {
  value: JsonValue;
  directives: KodaDirectives;
}
type KodaStreamEvent = {
  type: "directive";
  name: string;
  params: Record<string, string>;
} | {
  type: "startObject";
} | {
  type: "endObject";
} | {
  type: "startArray";
  length: number;
} | {
  type: "endArray";
} | {
  type: "key";
  key: string;
  wasQuoted?: boolean;
} | {
  type: "primitive";
  value: JsonPrimitive;
};
interface TruncationInfo {
  slotName: string;
  reason: string;
  removedTokens: number;
}
interface RenderedPrompt {
  text: string;
  tokenCount: number;
  truncated: TruncationInfo[];
  metadata: Record<string, string>;
}
interface RenderContext {
  tenant?: Record<string, string>;
  data?: Record<string, unknown>;
  input?: Record<string, string>;
  schema?: Record<string, SchemaDefinition>;
}
type ParseMode = "strict" | "coerce" | "partial" | "correct";
type SchemaFieldType = "string" | "number" | "integer" | "boolean" | "array" | "object";
interface SchemaFieldDefinition {
  type: SchemaFieldType;
  required?: boolean;
  optional?: boolean;
  items?: SchemaFieldDefinition | {
    type: SchemaFieldType;
  };
  properties?: SchemaDefinition;
  maxItems?: number;
  minItems?: number;
  enum?: JsonPrimitive[];
  description?: string;
}
type SchemaDefinition = Record<string, SchemaFieldDefinition>;
interface ValidationError {
  path: string;
  message: string;
  expected?: string;
  received?: string;
}
interface ParseResult<T = unknown> {
  ok: boolean;
  data?: T;
  errors?: ValidationError[];
  partial?: boolean;
}
interface LLMClient {
  complete(prompt: string): Promise<string>;
}
interface RetryOptions {
  llm: LLMClient;
  maxRetries: number;
  strategy: "correct" | "regenerate";
  includeErrors: boolean;
}
//#endregion
//#region src/template/budget.d.ts
type TokenCounter = (text: string) => number;
//#endregion
//#region src/template/renderer.d.ts
declare class KodaTemplate {
  private ast;
  private counter;
  private constructor();
  static define(source: string, counter?: TokenCounter): KodaTemplate;
  static load(_name: string): KodaTemplate;
  render(context: RenderContext): RenderedPrompt;
}
//#endregion
//#region src/parse/schema.d.ts
declare class KodaSchema {
  readonly definition: SchemaDefinition;
  private constructor();
  static define(definition: SchemaDefinition): KodaSchema;
  static toJsonSchema(schema: KodaSchema): Record<string, unknown>;
  static fromJsonSchema(jsonSchema: Record<string, unknown>): KodaSchema;
}
//#endregion
//#region src/parse/modes.d.ts
declare function applyMode<T = unknown>(raw: unknown, schema: KodaSchema, mode: ParseMode): ParseResult<T>;
//#endregion
//#region src/parse/retry.d.ts
declare function parseWithRetry<T = unknown>(input: string, schema: KodaSchema, options: RetryOptions): Promise<ParseResult<T>>;
//#endregion
//#region src/constants.d.ts
declare const DELIMITERS: {
  readonly comma: ",";
  readonly tab: "	";
  readonly pipe: "|";
};
declare const DEFAULT_DELIMITER: Delimiter;
//#endregion
//#region src/index.d.ts
declare function encode(input: unknown, options?: EncodeOptions): string;
declare function encodeLines(input: unknown, options?: EncodeOptions): Iterable<string>;
declare function decode(input: string, options?: DecodeOptions): JsonValue;
declare function decodeWithDirectives(input: string, options?: DecodeOptions): DecodeResult;
//#endregion
export { DEFAULT_DELIMITER, DELIMITERS, type DecodeOptions, type DecodeResult, type Delimiter, type EncodeOptions, type JsonArray, type JsonObject, type JsonPrimitive, type JsonValue, type KodaDirectives, KodaSchema, type KodaStreamEvent, KodaTemplate, type LLMClient, type ParseMode, type ParseResult, type RenderContext, type RenderedPrompt, type RetryOptions, type SchemaDefinition, type SchemaFieldDefinition, type TruncationInfo, type ValidationError, decode, decodeWithDirectives, encode, encodeLines, applyMode as kodaParse, parseWithRetry as kodaParseWithRetry };