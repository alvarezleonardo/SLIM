# SLIM — Knowledge-Optimized Data Architecture

## Design Specification

**Date**: 2026-04-06
**Author**: Leonardo Alvarez
**Status**: Draft
**Version**: 1.0

---

## 1. Vision

SLIM is a full-pipeline toolkit for efficient communication between structured data and LLMs. It combines three layers:

1. **SLIM Format** — A token-efficient serialization format with native support for tabular data, multi-tenant scoping, semantic metadata, and intelligent truncation
2. **SLIM Templates** — A prompt template system that natively understands the SLIM format and composes context from multiple sources with token budget awareness
3. **SLIM Parse** — Output parsing with schema validation, typed results, and automatic retry with LLM correction

### Differentiators

- Not just a format (like YAML/CSV) — it's the complete pipeline
- Not just a prompt framework (like LangChain) — it has its own optimized format
- Includes automated benchmarks + visual dashboard comparing against JSON, YAML, XML, CSV, Markdown Tables
- Multi-tenant aware from the ground up
- Directive system (`@context`, `@budget`, `@schema`, `@priority`) that no other format provides

---

## 2. SLIM Format

### 2.1 Syntax

```
@context tenant=store_alpha env=prod
@budget tokens=2000

catalog[3]{id,nombre,precio,categoria}:
  1, Burger Classic, 8500, Main Items
  2, Sport Shoes, 6200, Footwear
  3, Basic T-Shirt, 4500, Apparel

ventas.hoy:
  total: 1250000
  tickets: 87
  promedio: 14367.81

ventas.top[3]{articulo,cantidad,monto}:
  Burger Classic, 34, 289000
  Running Shoes, 28, 252000
  Sport Shoes, 22, 136400
```

### 2.2 Format Features

| Feature | JSON | YAML | CSV | SLIM |
|---------|------|------|-----|------|
| Token-efficient | No | Medium | Yes | Yes |
| Nested data | Yes | Yes | No | Yes |
| Tabular data | Verbose | Verbose | Yes | Yes |
| Metadata/directives | No | No | No | Yes |
| Multi-tenant | No | No | No | Yes |
| Schema hints | No | No | Header row | Yes (inline types) |
| Streaming | No | No | Yes | Yes |

### 2.3 Directives

Directives are lines prefixed with `@` that provide metadata and control behavior:

- `@context` — Metadata about the data scope (tenant, environment, timestamp)
  - Example: `@context tenant=store_alpha env=prod ts=2026-04-06T14:30:00Z`
- `@budget` — Token limit for the data section; the encoder truncates/prioritizes data intelligently when encoding standalone data (not templates). In template context, the template's `@budget` takes precedence and controls truncation across all slots.
  - Example: `@budget tokens=2000`
- `@schema` — Type hints for parser and LLM understanding
  - Example: `@schema ventas.total=number ventas.tickets=integer`
- `@priority` — Marks which sections are more important when truncation is needed
  - Example: `@priority high=ventas medium=catalog low=historico`

### 2.4 Data Structures

**Objects** — YAML-style indentation:
```
ventas.hoy:
  total: 1250000
  tickets: 87
```

**Tabular arrays** — CSV-style with header:
```
catalog[3]{id,nombre,precio}:
  1, Burger Classic, 8500
  2, Sport Shoes, 6200
  3, Basic T-Shirt, 4500
```

**Simple arrays**:
```
tags[3]: promo, destacado, nuevo
```

**Key folding** — Dotted paths collapse nested single-key objects:
```
ventas.hoy.total: 1250000
// equivalent to: ventas: { hoy: { total: 1250000 } }
```

### 2.5 Public API (Format)

```typescript
// Encoding
encode(input: JsonValue, options?: EncodeOptions): string
encodeLines(input: JsonValue, options?: EncodeOptions): Iterable<string>

// Decoding
decode(input: string, options?: DecodeOptions): JsonValue
decodeFromLines(lines: Iterable<string>, options?: DecodeOptions): JsonValue
decodeStreamSync(lines: Iterable<string>, options?: DecodeOptions): Iterable<SlimStreamEvent>
decodeStream(source: AsyncIterable<string>, options?: DecodeOptions): AsyncIterable<SlimStreamEvent>
```

```typescript
interface EncodeOptions {
  indent?: number              // Default: 2
  delimiter?: ',' | '\t' | '|' // Default: ','
  keyFolding?: 'off' | 'safe'  // Default: 'off'
  flattenDepth?: number         // Default: Infinity
  directives?: {
    context?: Record<string, string>
    budget?: { tokens: number }
    priority?: Record<string, 'high' | 'medium' | 'low'>
    schema?: Record<string, string>
  }
  replacer?: EncodeReplacer
}

interface DecodeOptions {
  indent?: number              // Default: 2
  strict?: boolean             // Default: true
  expandPaths?: 'off' | 'safe' // Default: 'off'
  parseDirectives?: boolean     // Default: true
}
```

---

## 3. SLIM Templates

### 3.1 Template Syntax

```
@template analisis-ventas
@model claude-sonnet
@budget tokens=4000

# Rol
Sos un analista de negocio.

# Contexto del local
{{context:tenant}}

# Datos de ventas
{{data:ventas | format=koda | priority=high}}

# Catálogo actual
{{data:catalog | format=koda | priority=medium}}

# Pregunta
{{input:query}}

# Respuesta esperada
{{schema:output}}
```

### 3.2 Slot Types

- `{{data:<name>}}` — Data slot. Takes raw data and serializes it in SLIM format automatically
- `{{context:<name>}}` — Injects tenant/environment context from config
- `{{input:<name>}}` — User-provided input (query, instruction, etc.)
- `{{schema:<name>}}` — Injects the expected output schema for the LLM
- `{{include:<template>}}` — Includes another template (composable)

### 3.3 Budget-Aware Composition

When the rendered template exceeds the `@budget`:
1. Sections with `priority=low` are truncated first
2. Then `priority=medium`
3. Never truncates `priority=high` unless it alone exceeds the budget
4. Never cuts data mid-row in tabular arrays
5. Reports what was truncated and why

### 3.4 Public API (Templates)

```typescript
import { SlimTemplate } from '@slim-format/core'

// Load from file
const template = SlimTemplate.load('analisis-ventas')

// Or define inline
const template = SlimTemplate.define(`
  @template inline-analysis
  @budget tokens=2000
  # Data
  {{data:ventas | format=koda}}
  # Question
  {{input:query}}
`)

// Render
const prompt = template.render({
  tenant: { id: 'store_alpha', env: 'prod' },
  data: { ventas: ventasData, catalog: catalogData },
  input: { query: '¿Cuál fue el producto más rentable hoy?' },
  schema: AnalisisVentasSchema
})

prompt.text        // string ready to send to LLM
prompt.tokenCount  // estimated token count
prompt.truncated   // which sections were truncated and why
prompt.metadata    // parsed directives (@context, @model, etc.)
```

---

## 4. SLIM Parse

### 4.1 Schema Definition

```typescript
import { SlimSchema } from '@slim-format/core'

const AnalisisVentas = SlimSchema.define({
  producto_top: { type: 'string', required: true },
  motivo: { type: 'string', required: true },
  metricas: {
    type: 'object',
    properties: {
      cantidad_vendida: { type: 'number' },
      monto_total: { type: 'number' },
      margen_estimado: { type: 'number', optional: true }
    }
  },
  recomendaciones: { type: 'array', items: { type: 'string' }, maxItems: 5 }
})
```

### 4.2 Parsing

```typescript
import { SlimParse } from '@slim-format/core'

const result = SlimParse.parse(llmResponse, AnalisisVentas)

if (result.ok) {
  result.data   // typed: { producto_top: string, motivo: string, ... }
} else {
  result.errors // array of validation errors with paths
}
```

### 4.3 Parse Modes

| Mode | Description | Use Case |
|------|-------------|----------|
| `strict` | Rejects if schema doesn't match exactly | Production, critical data |
| `coerce` | Attempts type casting (string "42" -> number 42) | Tolerant data processing |
| `partial` | Accepts incomplete responses, marks what's missing | Streaming, long responses |
| `correct` | Automatic retry sending errors to LLM | When accuracy > latency |

### 4.4 Retry with Auto-Correction

```typescript
const result = await SlimParse.parseWithRetry(llmResponse, AnalisisVentas, {
  llm: claudeClient,
  maxRetries: 2,
  strategy: 'correct',    // 'correct' | 'regenerate'
  includeErrors: true
})
```

- `correct` strategy: sends validation errors back to the LLM asking it to fix only the invalid parts
- `regenerate` strategy: requests a complete new response with the schema reinforced

### 4.5 Public API (Parse)

```typescript
// Sync parsing
SlimParse.parse(input: string, schema: SlimSchema, mode?: ParseMode): ParseResult<T>

// Async with retry
SlimParse.parseWithRetry(input: string, schema: SlimSchema, options: RetryOptions): Promise<ParseResult<T>>

// Schema utilities
SlimSchema.define(definition: SchemaDefinition): SlimSchema
SlimSchema.toJsonSchema(schema: SlimSchema): JsonSchema
SlimSchema.fromJsonSchema(jsonSchema: JsonSchema): SlimSchema
```

---

## 5. CLI

### 5.1 Commands

```bash
# Encode JSON to SLIM
koda encode input.json -o output.koda

# Decode SLIM to JSON
koda decode input.koda -o output.json

# Validate SLIM file
koda validate input.koda --strict

# Run benchmarks
koda benchmark --suite token-efficiency --formats json,yaml,csv,koda

# Auto-detect direction (like toon)
cat data.json | koda > data.koda
cat data.koda | koda > data.json
```

### 5.2 CLI Options

```
koda <command> [input] [options]

Commands:
  encode              Encode JSON to SLIM
  decode              Decode SLIM to JSON
  validate            Validate a SLIM file against schema
  benchmark           Run benchmarks

Global Options:
  --output, -o FILE         Output file
  --delimiter CHAR          Delimiter: , | \t | |
  --indent N                Indentation size (default: 2)
  --strict                  Enable strict mode
  --keyFolding MODE         off, safe (default: off)
  --expandPaths MODE        off, safe (default: off)
  --stats                   Show token statistics
  --context KEY=VALUE       Add @context directive
  --budget N                Set @budget tokens
```

---

## 6. Benchmarks + Dashboard

### 6.1 Benchmark Suites

| Suite | What it Compares | Metrics |
|-------|-----------------|---------|
| **Token Efficiency** | SLIM vs JSON vs YAML vs XML vs CSV vs Markdown Tables | Tokens per dataset, compression ratio, estimated USD cost |
| **LLM Accuracy** | Does the LLM answer better with SLIM vs other formats? | % correct answers per format, per question type |
| **Parse Modes** | strict vs coerce vs partial vs correct | Accuracy, average latency, extra tokens from retries |
| **Budget Truncation** | Does smart prioritization maintain accuracy when truncating? | Accuracy at 100%/75%/50%/25% of budget |
| **Multi-tenant** | Overhead of `@context` metadata vs accuracy benefit | Extra tokens vs % improvement in scoped responses |

### 6.2 Test Datasets

**Retail domain**:
- Product catalogs with categories, prices, variants
- Daily sales summaries with breakdowns
- Stock levels and supplier data
- Ticket details with items, payments, discounts

**Generic domain** (for community adoption):
- E-commerce product catalogs
- Server logs and error traces
- Analytics events
- Nested configuration files

### 6.3 LLM Providers

Benchmarks run against (minimum):
- Claude (Sonnet, Haiku)
- GPT-4o, GPT-4o-mini
- Gemini 2.0 Flash

### 6.4 Dashboard

Static HTML site deployable on GitHub Pages:

```
dashboard/
├── index.html              ← Landing with executive summary
├── token-efficiency/       ← Bar charts: tokens per format
├── accuracy/               ← Heatmaps: accuracy per format x LLM
├── parse-modes/            ← Comparison of the 4 modes
├── budget/                 ← Accuracy vs budget curves
└── raw-data/               ← Downloadable JSONs with raw results
```

- Charts generated with Chart.js
- Single command to regenerate: `pnpm run benchmark:report`
- Auto-deployed via GitHub Actions on push to main

---

## 7. Project Structure

```
koda/
├── packages/
│   ├── core/                          # @slim-format/core
│   │   ├── src/
│   │   │   ├── format/                # SLIM Format (encode/decode)
│   │   │   │   ├── encode/
│   │   │   │   ├── decode/
│   │   │   │   ├── directives/        # @context, @budget, @schema, @priority
│   │   │   │   └── shared/
│   │   │   ├── template/              # SLIM Templates
│   │   │   │   ├── parser.ts
│   │   │   │   ├── renderer.ts
│   │   │   │   ├── budget.ts
│   │   │   │   └── slots.ts
│   │   │   ├── parse/                 # SLIM Parse (output)
│   │   │   │   ├── schema.ts
│   │   │   │   ├── validator.ts
│   │   │   │   ├── coerce.ts
│   │   │   │   ├── retry.ts
│   │   │   │   └── modes.ts
│   │   │   ├── types.ts
│   │   │   ├── constants.ts
│   │   │   └── index.ts
│   │   └── test/
│   │
│   └── cli/                           # @slim-format/cli
│       ├── src/
│       │   ├── commands/
│       │   │   ├── encode.ts
│       │   │   ├── decode.ts
│       │   │   ├── validate.ts
│       │   │   └── benchmark.ts
│       │   └── index.ts
│       └── test/
│
├── benchmarks/
│   ├── src/
│   │   ├── suites/
│   │   │   ├── token-efficiency.ts
│   │   │   ├── accuracy.ts
│   │   │   ├── parse-modes.ts
│   │   │   ├── budget-truncation.ts
│   │   │   └── multi-tenant.ts
│   │   ├── datasets/
│   │   │   ├── retail/
│   │   │   └── generic/
│   │   ├── llm-providers/
│   │   └── report/
│   │       ├── generator.ts
│   │       └── charts.ts
│   └── results/
│
├── dashboard/
│   ├── index.html
│   ├── src/
│   └── public/
│
├── docs/                              # VitePress documentation
│
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.json
└── eslint.config.ts
```

### 7.1 Tech Stack

- **Language**: TypeScript
- **Package manager**: pnpm workspaces (monorepo)
- **Build**: tsdown
- **Testing**: Vitest
- **Documentation**: VitePress
- **Dashboard charts**: Chart.js
- **CLI framework**: citty
- **Token counting**: tokenx / gpt-tokenizer
- **CI/CD**: GitHub Actions
- **Dashboard hosting**: GitHub Pages

### 7.2 npm Packages

- `@slim-format/core` — Format + Templates + Parse
- `@slim-format/cli` — Command-line tool

---

## 8. Success Criteria

1. **Token efficiency**: SLIM uses 30-50% fewer tokens than JSON across all test datasets
2. **LLM accuracy**: Equal or better accuracy than JSON/YAML when LLMs answer questions about SLIM-formatted data
3. **Lossless round-trip**: Perfect JSON <-> SLIM conversion with zero data loss
4. **Parse reliability**: strict mode catches 100% of schema violations; correct mode achieves >95% valid output after retries
5. **Dashboard**: Visual, shareable benchmark results deployable on GitHub Pages
6. **Test coverage**: Comprehensive test suite with spec conformance tests
7. **Documentation**: Complete VitePress docs with examples for all features
8. **Community-ready**: MIT license, clean API, published on npm
