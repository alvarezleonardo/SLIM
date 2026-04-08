# SLIM Phase 1: Format (Encode/Decode) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the SLIM format core library — a token-efficient, lossless serialization format with directives, tabular arrays, key folding, and streaming support.

**Architecture:** Generator-based encoder yields lines incrementally. Streaming decoder emits typed events. Directives (`@context`, `@budget`, `@schema`, `@priority`) are first-class parsed metadata. All code is ESM-first TypeScript with strict mode.

**Tech Stack:** TypeScript 5.9+, pnpm workspaces, tsdown (build), Vitest (test), ESLint with @antfu/eslint-config

---

## File Map

```
SLIM/
├── package.json                          # Root monorepo config
├── pnpm-workspace.yaml                   # Workspace definition
├── tsconfig.json                         # Shared TS config (strict)
├── eslint.config.ts                      # Linting config
├── packages/
│   └── core/
│       ├── package.json                  # @slim-format/core
│       ├── tsdown.config.ts              # Build config
│       ├── src/
│       │   ├── index.ts                  # Public API surface
│       │   ├── types.ts                  # All type definitions
│       │   ├── constants.ts              # Delimiters, chars, literals
│       │   ├── format/
│       │   │   ├── encode/
│       │   │   │   ├── encoders.ts       # Main encoder (generator-based)
│       │   │   │   ├── primitives.ts     # Primitive value encoding
│       │   │   │   ├── normalize.ts      # Value normalization (Date, NaN, etc.)
│       │   │   │   ├── folding.ts        # Key folding (dotted paths)
│       │   │   │   └── replacer.ts       # Custom replacer support
│       │   │   ├── decode/
│       │   │   │   ├── decoders.ts       # Main decoder (streaming events)
│       │   │   │   ├── scanner.ts        # Line tokenizer
│       │   │   │   ├── parser.ts         # Array header parsing
│       │   │   │   ├── event-builder.ts  # Events → JsonValue
│       │   │   │   ├── expand.ts         # Path expansion (dotted → nested)
│       │   │   │   └── validation.ts     # Strict mode checks
│       │   │   ├── directives/
│       │   │   │   ├── parser.ts         # Parse @context, @budget, etc.
│       │   │   │   ├── emitter.ts        # Serialize directives to string
│       │   │   │   └── types.ts          # Directive type definitions
│       │   │   └── shared/
│       │   │       ├── string-utils.ts   # Escape/unescape, quoting
│       │   │       ├── literal-utils.ts  # Literal detection (null, true, false)
│       │   │       └── validation.ts     # Safe-unquoted checks
│       │   └── __tests__/                # Colocated test directory
│       │       ├── encode.test.ts
│       │       ├── decode.test.ts
│       │       ├── directives.test.ts
│       │       ├── round-trip.test.ts
│       │       ├── streaming.test.ts
│       │       ├── folding.test.ts
│       │       └── normalization.test.ts
│       └── dist/                         # Built output (gitignored)
```

---

## Task 1: Monorepo Scaffold

**Files:**
- Create: `SLIM/package.json`
- Create: `SLIM/pnpm-workspace.yaml`
- Create: `SLIM/tsconfig.json`
- Create: `SLIM/eslint.config.ts`
- Create: `SLIM/.gitignore`
- Create: `SLIM/packages/core/package.json`
- Create: `SLIM/packages/core/tsdown.config.ts`
- Create: `SLIM/packages/core/tsconfig.json`

- [ ] **Step 1: Initialize git repo**

```bash
cd /Users/leoalvarez/Desarrollo/GitRepoNuevo/SLIM
git init
```

- [ ] **Step 2: Create root package.json**

Create `SLIM/package.json`:
```json
{
  "name": "koda-monorepo",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@10.30.3",
  "scripts": {
    "build": "pnpm -r --filter=./packages/** run build",
    "test": "pnpm -r test",
    "test:types": "tsc --noEmit",
    "lint": "eslint .",
    "lint:fix": "eslint . --fix"
  },
  "devDependencies": {
    "@antfu/eslint-config": "^4.13.2",
    "eslint": "^10.0.2",
    "typescript": "^5.9.3",
    "vitest": "^4.0.18",
    "tsdown": "^0.21.0"
  }
}
```

- [ ] **Step 3: Create pnpm-workspace.yaml**

Create `SLIM/pnpm-workspace.yaml`:
```yaml
packages:
  - packages/*
  - benchmarks
  - docs
onlyBuiltDependencies:
  - '@parcel/watcher'
  - esbuild
```

- [ ] **Step 4: Create root tsconfig.json**

Create `SLIM/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "declaration": true,
    "isolatedDeclarations": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "noEmit": true,
    "verbatimModuleSyntax": true
  },
  "include": ["packages/*/src"]
}
```

- [ ] **Step 5: Create eslint.config.ts**

Create `SLIM/eslint.config.ts`:
```typescript
import antfu from '@antfu/eslint-config'

export default antfu({
  rules: {
    'no-cond-assign': 'off',
  },
})
```

- [ ] **Step 6: Create .gitignore**

Create `SLIM/.gitignore`:
```
node_modules
dist
*.tgz
.DS_Store
```

- [ ] **Step 7: Create core package.json**

Create `SLIM/packages/core/package.json`:
```json
{
  "name": "@slim-format/core",
  "version": "0.1.0",
  "description": "SLIM — Knowledge-Optimized Data Architecture. Full-pipeline toolkit for efficient LLM data communication.",
  "type": "module",
  "license": "MIT",
  "sideEffects": false,
  "exports": {
    ".": {
      "types": "./dist/index.d.mts",
      "default": "./dist/index.mjs"
    }
  },
  "main": "./dist/index.mjs",
  "types": "./dist/index.d.mts",
  "files": ["dist"],
  "scripts": {
    "build": "tsdown",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "tsdown": "^0.21.0",
    "vitest": "^4.0.18"
  }
}
```

- [ ] **Step 8: Create core tsdown.config.ts**

Create `SLIM/packages/core/tsdown.config.ts`:
```typescript
import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: 'src/index.ts',
  dts: true,
})
```

- [ ] **Step 9: Create core tsconfig.json**

Create `SLIM/packages/core/tsconfig.json`:
```json
{
  "extends": "../../tsconfig.json",
  "include": ["src"]
}
```

- [ ] **Step 10: Install dependencies and verify**

```bash
cd /Users/leoalvarez/Desarrollo/GitRepoNuevo/SLIM
pnpm install
```

Expected: Clean install with no errors.

- [ ] **Step 11: Commit scaffold**

```bash
git add -A
git commit -m "chore: scaffold SLIM monorepo with core package"
```

---

## Task 2: Types and Constants

**Files:**
- Create: `packages/core/src/types.ts`
- Create: `packages/core/src/constants.ts`
- Create: `packages/core/src/index.ts` (stub)

- [ ] **Step 1: Create types.ts**

Create `SLIM/packages/core/src/types.ts`:
```typescript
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
```

- [ ] **Step 2: Create constants.ts**

Create `SLIM/packages/core/src/constants.ts`:
```typescript
// Delimiters
export const DELIMITERS = {
  comma: ',' as const,
  tab: '\t' as const,
  pipe: '|' as const,
} as const

export type DelimiterKey = keyof typeof DELIMITERS
export const DEFAULT_DELIMITER = DELIMITERS.comma
export const DEFAULT_INDENT = 2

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
export function resolveEncodeOptions(options?: import('./types.ts').EncodeOptions): import('./types.ts').ResolvedEncodeOptions {
  return {
    indent: options?.indent ?? DEFAULT_INDENT,
    delimiter: options?.delimiter ?? DEFAULT_DELIMITER,
    keyFolding: options?.keyFolding ?? 'off',
    flattenDepth: options?.flattenDepth ?? Infinity,
    directives: options?.directives,
    replacer: options?.replacer,
  }
}

export function resolveDecodeOptions(options?: import('./types.ts').DecodeOptions): import('./types.ts').ResolvedDecodeOptions {
  return {
    indent: options?.indent ?? DEFAULT_INDENT,
    strict: options?.strict ?? true,
    expandPaths: options?.expandPaths ?? 'off',
    parseDirectives: options?.parseDirectives ?? true,
  }
}
```

- [ ] **Step 3: Create stub index.ts**

Create `SLIM/packages/core/src/index.ts`:
```typescript
// Types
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
} from './types.ts'

// Constants
export { DEFAULT_DELIMITER, DELIMITERS } from './constants.ts'
```

- [ ] **Step 4: Verify build**

```bash
cd /Users/leoalvarez/Desarrollo/GitRepoNuevo/SLIM
pnpm run build
```

Expected: Clean build with types exported.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/types.ts packages/core/src/constants.ts packages/core/src/index.ts
git commit -m "feat: add core types, constants, and public API stub"
```

---

## Task 3: Shared Utilities

**Files:**
- Create: `packages/core/src/format/shared/string-utils.ts`
- Create: `packages/core/src/format/shared/literal-utils.ts`
- Create: `packages/core/src/format/shared/validation.ts`
- Test: `packages/core/src/__tests__/shared-utils.test.ts`

- [ ] **Step 1: Write failing tests for string utilities**

Create `SLIM/packages/core/src/__tests__/shared-utils.test.ts`:
```typescript
import { describe, expect, it } from 'vitest'
import { escapeString, unescapeString, quoteIfNeeded } from '../format/shared/string-utils.ts'
import { parseLiteral, isLiteral } from '../format/shared/literal-utils.ts'
import { isSafeUnquoted, isValidUnquotedKey } from '../format/shared/validation.ts'

describe('string-utils', () => {
  describe('escapeString', () => {
    it('escapes backslashes', () => {
      expect(escapeString('a\\b')).toBe('a\\\\b')
    })
    it('escapes double quotes', () => {
      expect(escapeString('say "hi"')).toBe('say \\"hi\\"')
    })
    it('escapes newlines and tabs', () => {
      expect(escapeString('a\nb\tc')).toBe('a\\nb\\tc')
    })
    it('passes through plain strings', () => {
      expect(escapeString('hello')).toBe('hello')
    })
  })

  describe('unescapeString', () => {
    it('unescapes backslashes', () => {
      expect(unescapeString('a\\\\b')).toBe('a\\b')
    })
    it('unescapes double quotes', () => {
      expect(unescapeString('say \\"hi\\"')).toBe('say "hi"')
    })
    it('unescapes newlines and tabs', () => {
      expect(unescapeString('a\\nb\\tc')).toBe('a\nb\tc')
    })
    it('round-trips with escapeString', () => {
      const original = 'line1\nline2\t"quoted"\\'
      expect(unescapeString(escapeString(original))).toBe(original)
    })
  })

  describe('quoteIfNeeded', () => {
    it('returns plain string if safe', () => {
      expect(quoteIfNeeded('hello', ',')).toBe('hello')
    })
    it('quotes strings with commas when comma delimiter', () => {
      expect(quoteIfNeeded('a, b', ',')).toBe('"a, b"')
    })
    it('quotes strings with colons', () => {
      expect(quoteIfNeeded('key: value', ',')).toBe('"key: value"')
    })
    it('quotes empty string', () => {
      expect(quoteIfNeeded('', ',')).toBe('""')
    })
  })
})

describe('literal-utils', () => {
  describe('parseLiteral', () => {
    it('parses null', () => {
      expect(parseLiteral('null')).toBe(null)
    })
    it('parses true', () => {
      expect(parseLiteral('true')).toBe(true)
    })
    it('parses false', () => {
      expect(parseLiteral('false')).toBe(false)
    })
    it('parses integers', () => {
      expect(parseLiteral('42')).toBe(42)
    })
    it('parses negative floats', () => {
      expect(parseLiteral('-3.14')).toBe(-3.14)
    })
    it('returns undefined for non-literals', () => {
      expect(parseLiteral('hello')).toBeUndefined()
    })
  })

  describe('isLiteral', () => {
    it('recognizes null/true/false', () => {
      expect(isLiteral('null')).toBe(true)
      expect(isLiteral('true')).toBe(true)
      expect(isLiteral('false')).toBe(true)
    })
    it('recognizes numbers', () => {
      expect(isLiteral('42')).toBe(true)
      expect(isLiteral('-3.14')).toBe(true)
    })
    it('rejects plain strings', () => {
      expect(isLiteral('hello')).toBe(false)
    })
  })
})

describe('validation', () => {
  describe('isSafeUnquoted', () => {
    it('allows simple strings', () => {
      expect(isSafeUnquoted('hello', ',')).toBe(true)
    })
    it('rejects strings with delimiter', () => {
      expect(isSafeUnquoted('a, b', ',')).toBe(false)
    })
    it('rejects strings with colon', () => {
      expect(isSafeUnquoted('a: b', ',')).toBe(false)
    })
    it('rejects empty strings', () => {
      expect(isSafeUnquoted('', ',')).toBe(false)
    })
    it('rejects strings starting with quote', () => {
      expect(isSafeUnquoted('"hello"', ',')).toBe(false)
    })
  })

  describe('isValidUnquotedKey', () => {
    it('allows simple keys', () => {
      expect(isValidUnquotedKey('name')).toBe(true)
    })
    it('allows dotted keys', () => {
      expect(isValidUnquotedKey('ventas.hoy')).toBe(true)
    })
    it('rejects keys with spaces', () => {
      expect(isValidUnquotedKey('my key')).toBe(false)
    })
    it('rejects keys with colons', () => {
      expect(isValidUnquotedKey('key:value')).toBe(false)
    })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd /Users/leoalvarez/Desarrollo/GitRepoNuevo/SLIM/packages/core
pnpm vitest run src/__tests__/shared-utils.test.ts
```

Expected: FAIL — modules not found.

- [ ] **Step 3: Implement string-utils.ts**

Create `SLIM/packages/core/src/format/shared/string-utils.ts`:
```typescript
const ESCAPE_MAP: Record<string, string> = {
  '\\': '\\\\',
  '"': '\\"',
  '\n': '\\n',
  '\r': '\\r',
  '\t': '\\t',
}

const UNESCAPE_MAP: Record<string, string> = {
  '\\': '\\',
  '"': '"',
  'n': '\n',
  'r': '\r',
  't': '\t',
}

export function escapeString(value: string): string {
  let result = ''
  for (const char of value) {
    result += ESCAPE_MAP[char] ?? char
  }
  return result
}

export function unescapeString(value: string): string {
  let result = ''
  let i = 0
  while (i < value.length) {
    if (value[i] === '\\' && i + 1 < value.length) {
      const next = value[i + 1]!
      result += UNESCAPE_MAP[next] ?? next
      i += 2
    }
    else {
      result += value[i]
      i++
    }
  }
  return result
}

export function quoteIfNeeded(value: string, delimiter: string): string {
  if (value === '' || value.includes(delimiter) || value.includes(':') || value.includes('"') || value.includes('\n') || value.includes('\\') || value.startsWith(' ') || value.endsWith(' ')) {
    return `"${escapeString(value)}"`
  }
  return value
}
```

- [ ] **Step 4: Implement literal-utils.ts**

Create `SLIM/packages/core/src/format/shared/literal-utils.ts`:
```typescript
const NUMBER_RE = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/

export function parseLiteral(value: string): string | number | boolean | null | undefined {
  if (value === 'null') return null
  if (value === 'true') return true
  if (value === 'false') return false
  if (NUMBER_RE.test(value)) return Number(value)
  return undefined
}

export function isLiteral(value: string): boolean {
  return parseLiteral(value) !== undefined || value === 'null'
}
```

- [ ] **Step 5: Implement validation.ts**

Create `SLIM/packages/core/src/format/shared/validation.ts`:
```typescript
const UNSAFE_VALUE_CHARS = new Set([':', '"', '\\', '\n', '\r'])

export function isSafeUnquoted(value: string, delimiter: string): boolean {
  if (value === '' || value.startsWith(' ') || value.endsWith(' ') || value.startsWith('"')) {
    return false
  }
  for (const char of value) {
    if (char === delimiter || UNSAFE_VALUE_CHARS.has(char)) {
      return false
    }
  }
  return true
}

const UNSAFE_KEY_RE = /[\s:[\]{}",\\]/

export function isValidUnquotedKey(key: string): boolean {
  if (key === '') return false
  return !UNSAFE_KEY_RE.test(key)
}
```

- [ ] **Step 6: Run tests to verify they pass**

```bash
cd /Users/leoalvarez/Desarrollo/GitRepoNuevo/SLIM/packages/core
pnpm vitest run src/__tests__/shared-utils.test.ts
```

Expected: ALL PASS.

- [ ] **Step 7: Commit**

```bash
git add packages/core/src/format/shared/ packages/core/src/__tests__/shared-utils.test.ts
git commit -m "feat: add shared string, literal, and validation utilities"
```

---

## Task 4: Directives Parser and Emitter

**Files:**
- Create: `packages/core/src/format/directives/types.ts`
- Create: `packages/core/src/format/directives/parser.ts`
- Create: `packages/core/src/format/directives/emitter.ts`
- Test: `packages/core/src/__tests__/directives.test.ts`

- [ ] **Step 1: Write failing tests for directives**

Create `SLIM/packages/core/src/__tests__/directives.test.ts`:
```typescript
import { describe, expect, it } from 'vitest'
import { parseDirectiveLine, parseAllDirectives } from '../format/directives/parser.ts'
import { emitDirectives } from '../format/directives/emitter.ts'
import type { SlimDirectives } from '../types.ts'

describe('directive parser', () => {
  describe('parseDirectiveLine', () => {
    it('parses @context with key=value pairs', () => {
      const result = parseDirectiveLine('@context tenant=store_alpha env=prod')
      expect(result).toEqual({ name: 'context', params: { tenant: 'store_alpha', env: 'prod' } })
    })

    it('parses @budget with tokens', () => {
      const result = parseDirectiveLine('@budget tokens=2000')
      expect(result).toEqual({ name: 'budget', params: { tokens: '2000' } })
    })

    it('parses @schema with type hints', () => {
      const result = parseDirectiveLine('@schema ventas.total=number ventas.tickets=integer')
      expect(result).toEqual({ name: 'schema', params: { 'ventas.total': 'number', 'ventas.tickets': 'integer' } })
    })

    it('parses @priority', () => {
      const result = parseDirectiveLine('@priority high=ventas medium=catalog low=historico')
      expect(result).toEqual({ name: 'priority', params: { high: 'ventas', medium: 'catalog', low: 'historico' } })
    })

    it('returns null for non-directive lines', () => {
      expect(parseDirectiveLine('key: value')).toBeNull()
      expect(parseDirectiveLine('  indented')).toBeNull()
      expect(parseDirectiveLine('')).toBeNull()
    })
  })

  describe('parseAllDirectives', () => {
    it('parses multiple directive lines into SlimDirectives', () => {
      const lines = [
        '@context tenant=store_alpha env=prod',
        '@budget tokens=2000',
        '@priority high=ventas medium=catalog',
      ]
      const result = parseAllDirectives(lines)
      expect(result).toEqual({
        context: { tenant: 'store_alpha', env: 'prod' },
        budget: { tokens: 2000 },
        priority: { high: 'ventas', medium: 'catalog' },
      })
    })

    it('returns empty object for no directives', () => {
      expect(parseAllDirectives([])).toEqual({})
    })
  })
})

describe('directive emitter', () => {
  it('emits @context line', () => {
    const directives: SlimDirectives = {
      context: { tenant: 'store_alpha', env: 'prod' },
    }
    const lines = emitDirectives(directives)
    expect(lines).toEqual(['@context tenant=store_alpha env=prod'])
  })

  it('emits @budget line', () => {
    const directives: SlimDirectives = {
      budget: { tokens: 2000 },
    }
    const lines = emitDirectives(directives)
    expect(lines).toEqual(['@budget tokens=2000'])
  })

  it('emits multiple directives in order', () => {
    const directives: SlimDirectives = {
      context: { tenant: 'store_alpha' },
      budget: { tokens: 4000 },
      priority: { high: 'ventas', low: 'historico' },
    }
    const lines = emitDirectives(directives)
    expect(lines).toEqual([
      '@context tenant=store_alpha',
      '@budget tokens=4000',
      '@priority high=ventas low=historico',
    ])
  })

  it('returns empty array for no directives', () => {
    expect(emitDirectives({})).toEqual([])
  })

  it('round-trips with parser', () => {
    const original: SlimDirectives = {
      context: { tenant: 'store_alpha', env: 'prod' },
      budget: { tokens: 3000 },
      schema: { 'ventas.total': 'number' },
      priority: { high: 'ventas', medium: 'catalog' },
    }
    const emitted = emitDirectives(original)
    const parsed = parseAllDirectives(emitted)
    expect(parsed).toEqual(original)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd /Users/leoalvarez/Desarrollo/GitRepoNuevo/SLIM/packages/core
pnpm vitest run src/__tests__/directives.test.ts
```

Expected: FAIL — modules not found.

- [ ] **Step 3: Implement directives/types.ts**

Create `SLIM/packages/core/src/format/directives/types.ts`:
```typescript
export interface ParsedDirective {
  name: string
  params: Record<string, string>
}
```

- [ ] **Step 4: Implement directives/parser.ts**

Create `SLIM/packages/core/src/format/directives/parser.ts`:
```typescript
import { DIRECTIVE_PREFIX, DIRECTIVE_BUDGET } from '../../constants.ts'
import type { SlimDirectives } from '../../types.ts'
import type { ParsedDirective } from './types.ts'

export function parseDirectiveLine(line: string): ParsedDirective | null {
  if (!line.startsWith(DIRECTIVE_PREFIX)) return null

  const spaceIndex = line.indexOf(' ')
  if (spaceIndex === -1) return null

  const name = line.slice(1, spaceIndex)
  const rest = line.slice(spaceIndex + 1)

  const params: Record<string, string> = {}
  for (const pair of rest.split(' ')) {
    const eqIndex = pair.indexOf('=')
    if (eqIndex === -1) continue
    const key = pair.slice(0, eqIndex)
    const value = pair.slice(eqIndex + 1)
    params[key] = value
  }

  return { name, params }
}

export function parseAllDirectives(lines: string[]): SlimDirectives {
  const result: SlimDirectives = {}

  for (const line of lines) {
    const directive = parseDirectiveLine(line)
    if (!directive) continue

    switch (directive.name) {
      case 'context':
        result.context = directive.params
        break
      case DIRECTIVE_BUDGET:
        result.budget = { tokens: Number(directive.params['tokens']) }
        break
      case 'schema':
        result.schema = directive.params
        break
      case 'priority':
        result.priority = directive.params as Record<string, 'high' | 'medium' | 'low'>
        break
    }
  }

  return result
}
```

- [ ] **Step 5: Implement directives/emitter.ts**

Create `SLIM/packages/core/src/format/directives/emitter.ts`:
```typescript
import type { SlimDirectives } from '../../types.ts'

function emitPairs(pairs: Record<string, string | number>): string {
  return Object.entries(pairs)
    .map(([k, v]) => `${k}=${v}`)
    .join(' ')
}

export function emitDirectives(directives: SlimDirectives): string[] {
  const lines: string[] = []

  if (directives.context && Object.keys(directives.context).length > 0) {
    lines.push(`@context ${emitPairs(directives.context)}`)
  }

  if (directives.budget) {
    lines.push(`@budget tokens=${directives.budget.tokens}`)
  }

  if (directives.schema && Object.keys(directives.schema).length > 0) {
    lines.push(`@schema ${emitPairs(directives.schema)}`)
  }

  if (directives.priority && Object.keys(directives.priority).length > 0) {
    lines.push(`@priority ${emitPairs(directives.priority)}`)
  }

  return lines
}
```

- [ ] **Step 6: Run tests to verify they pass**

```bash
cd /Users/leoalvarez/Desarrollo/GitRepoNuevo/SLIM/packages/core
pnpm vitest run src/__tests__/directives.test.ts
```

Expected: ALL PASS.

- [ ] **Step 7: Commit**

```bash
git add packages/core/src/format/directives/ packages/core/src/__tests__/directives.test.ts
git commit -m "feat: add directive parser and emitter (@context, @budget, @schema, @priority)"
```

---

## Task 5: Primitive Encoding and Normalization

**Files:**
- Create: `packages/core/src/format/encode/primitives.ts`
- Create: `packages/core/src/format/encode/normalize.ts`
- Create: `packages/core/src/format/encode/replacer.ts`
- Test: `packages/core/src/__tests__/encode-primitives.test.ts`

- [ ] **Step 1: Write failing tests**

Create `SLIM/packages/core/src/__tests__/encode-primitives.test.ts`:
```typescript
import { describe, expect, it } from 'vitest'
import { encodePrimitive, encodeKey, encodeAndJoinPrimitives, formatArrayHeader } from '../format/encode/primitives.ts'
import { normalizeValue } from '../format/encode/normalize.ts'

describe('encodePrimitive', () => {
  it('encodes null', () => {
    expect(encodePrimitive(null, ',')).toBe('null')
  })
  it('encodes true/false', () => {
    expect(encodePrimitive(true, ',')).toBe('true')
    expect(encodePrimitive(false, ',')).toBe('false')
  })
  it('encodes integers', () => {
    expect(encodePrimitive(42, ',')).toBe('42')
  })
  it('encodes floats', () => {
    expect(encodePrimitive(3.14, ',')).toBe('3.14')
  })
  it('encodes simple strings unquoted', () => {
    expect(encodePrimitive('hello', ',')).toBe('hello')
  })
  it('quotes strings with commas', () => {
    expect(encodePrimitive('a, b', ',')).toBe('"a, b"')
  })
  it('quotes strings that look like literals', () => {
    expect(encodePrimitive('null', ',')).toBe('"null"')
    expect(encodePrimitive('true', ',')).toBe('"true"')
    expect(encodePrimitive('42', ',')).toBe('"42"')
  })
  it('quotes empty strings', () => {
    expect(encodePrimitive('', ',')).toBe('""')
  })
})

describe('encodeKey', () => {
  it('returns simple keys as-is', () => {
    expect(encodeKey('name')).toBe('name')
  })
  it('quotes keys with spaces', () => {
    expect(encodeKey('my key')).toBe('"my key"')
  })
  it('allows dotted keys', () => {
    expect(encodeKey('ventas.hoy')).toBe('ventas.hoy')
  })
})

describe('encodeAndJoinPrimitives', () => {
  it('joins with comma delimiter', () => {
    expect(encodeAndJoinPrimitives(['ana', 'luis', 'sam'], ',')).toBe('ana, luis, sam')
  })
  it('joins with tab delimiter', () => {
    expect(encodeAndJoinPrimitives([1, 2, 3], '\t')).toBe('1\t2\t3')
  })
  it('joins with pipe delimiter', () => {
    expect(encodeAndJoinPrimitives([true, null, 'hi'], '|')).toBe('true|null|hi')
  })
})

describe('formatArrayHeader', () => {
  it('formats simple array header', () => {
    expect(formatArrayHeader(3)).toBe('[3]')
  })
  it('formats tabular array header with fields', () => {
    expect(formatArrayHeader(2, ['id', 'name', 'price'])).toBe('[2]{id,name,price}')
  })
})

describe('normalizeValue', () => {
  it('passes through primitives', () => {
    expect(normalizeValue(42)).toBe(42)
    expect(normalizeValue('hello')).toBe('hello')
    expect(normalizeValue(null)).toBe(null)
    expect(normalizeValue(true)).toBe(true)
  })
  it('converts Date to ISO string', () => {
    const date = new Date('2026-04-06T12:00:00Z')
    expect(normalizeValue(date)).toBe('2026-04-06T12:00:00.000Z')
  })
  it('converts NaN to null', () => {
    expect(normalizeValue(NaN)).toBe(null)
  })
  it('converts Infinity to null', () => {
    expect(normalizeValue(Infinity)).toBe(null)
    expect(normalizeValue(-Infinity)).toBe(null)
  })
  it('converts -0 to 0', () => {
    expect(Object.is(normalizeValue(-0), 0)).toBe(true)
  })
  it('converts undefined to null', () => {
    expect(normalizeValue(undefined)).toBe(null)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
pnpm vitest run src/__tests__/encode-primitives.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement normalize.ts**

Create `SLIM/packages/core/src/format/encode/normalize.ts`:
```typescript
import type { JsonValue } from '../../types.ts'

export function normalizeValue(value: unknown): JsonValue {
  if (value === undefined) return null
  if (value === null) return null

  if (typeof value === 'number') {
    if (Number.isNaN(value) || !Number.isFinite(value)) return null
    if (Object.is(value, -0)) return 0
    return value
  }

  if (typeof value === 'string' || typeof value === 'boolean') return value

  if (value instanceof Date) return value.toISOString()

  if (Array.isArray(value)) {
    return value.map(item => normalizeValue(item))
  }

  if (typeof value === 'object') {
    const result: Record<string, JsonValue> = {}
    for (const [k, v] of Object.entries(value)) {
      result[k] = normalizeValue(v)
    }
    return result
  }

  return null
}
```

- [ ] **Step 4: Implement primitives.ts**

Create `SLIM/packages/core/src/format/encode/primitives.ts`:
```typescript
import type { JsonPrimitive } from '../../types.ts'
import { isLiteral } from '../shared/literal-utils.ts'
import { isSafeUnquoted } from '../shared/validation.ts'
import { escapeString, quoteIfNeeded } from '../shared/string-utils.ts'
import { isValidUnquotedKey } from '../shared/validation.ts'

export function encodePrimitive(value: JsonPrimitive, delimiter: string): string {
  if (value === null) return 'null'
  if (typeof value === 'boolean') return String(value)
  if (typeof value === 'number') return String(value)

  // String — quote if it looks like a literal, is empty, or has unsafe chars
  if (value === '' || isLiteral(value) || !isSafeUnquoted(value, delimiter)) {
    return `"${escapeString(value)}"`
  }
  return value
}

export function encodeKey(key: string): string {
  if (key === '' || !isValidUnquotedKey(key)) {
    return `"${escapeString(key)}"`
  }
  return key
}

export function encodeAndJoinPrimitives(values: readonly JsonPrimitive[], delimiter: string): string {
  const separator = delimiter === ',' ? ', ' : delimiter
  return values.map(v => encodePrimitive(v, delimiter)).join(separator)
}

export function formatArrayHeader(length: number, fields?: string[]): string {
  let header = `[${length}]`
  if (fields && fields.length > 0) {
    header += `{${fields.join(',')}}`
  }
  return header
}
```

- [ ] **Step 5: Implement replacer.ts**

Create `SLIM/packages/core/src/format/encode/replacer.ts`:
```typescript
import type { EncodeReplacer, JsonValue } from '../../types.ts'

export function applyReplacer(key: string, value: JsonValue, replacer?: EncodeReplacer): JsonValue | undefined {
  if (!replacer) return value
  return replacer(key, value)
}
```

- [ ] **Step 6: Run tests to verify they pass**

```bash
pnpm vitest run src/__tests__/encode-primitives.test.ts
```

Expected: ALL PASS.

- [ ] **Step 7: Commit**

```bash
git add packages/core/src/format/encode/ packages/core/src/__tests__/encode-primitives.test.ts
git commit -m "feat: add primitive encoding, normalization, and replacer"
```

---

## Task 6: Key Folding

**Files:**
- Create: `packages/core/src/format/encode/folding.ts`
- Test: `packages/core/src/__tests__/folding.test.ts`

- [ ] **Step 1: Write failing tests**

Create `SLIM/packages/core/src/__tests__/folding.test.ts`:
```typescript
import { describe, expect, it } from 'vitest'
import { foldKeys, shouldFold } from '../format/encode/folding.ts'
import type { JsonObject } from '../types.ts'

describe('shouldFold', () => {
  it('returns true for single-key object with object value', () => {
    expect(shouldFold({ a: { b: 1 } })).toBe(true)
  })
  it('returns false for multi-key objects', () => {
    expect(shouldFold({ a: 1, b: 2 })).toBe(false)
  })
  it('returns false for non-object values', () => {
    expect(shouldFold({ a: 42 })).toBe(false)
  })
  it('returns false for arrays', () => {
    expect(shouldFold({ a: [1, 2] })).toBe(false)
  })
})

describe('foldKeys', () => {
  it('folds single-key chains into dotted paths', () => {
    const obj: JsonObject = { a: { b: { c: 42 } } }
    const result = foldKeys(obj, Infinity)
    expect(result).toEqual([{ path: 'a.b.c', value: 42 }])
  })

  it('respects flattenDepth limit', () => {
    const obj: JsonObject = { a: { b: { c: 42 } } }
    const result = foldKeys(obj, 1)
    expect(result).toEqual([{ path: 'a.b', value: { c: 42 } }])
  })

  it('stops folding at multi-key objects', () => {
    const obj: JsonObject = { a: { x: 1, y: 2 } }
    const result = foldKeys(obj, Infinity)
    expect(result).toEqual([{ path: 'a', value: { x: 1, y: 2 } }])
  })

  it('stops folding at arrays', () => {
    const obj: JsonObject = { a: { b: [1, 2, 3] } }
    const result = foldKeys(obj, Infinity)
    expect(result).toEqual([{ path: 'a.b', value: [1, 2, 3] }])
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
pnpm vitest run src/__tests__/folding.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement folding.ts**

Create `SLIM/packages/core/src/format/encode/folding.ts`:
```typescript
import type { JsonObject, JsonValue } from '../../types.ts'

export interface FoldedEntry {
  path: string
  value: JsonValue
}

export function shouldFold(obj: JsonValue): boolean {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return false
  const keys = Object.keys(obj)
  if (keys.length !== 1) return false
  const value = obj[keys[0]!]
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function foldKeys(obj: JsonObject, maxDepth: number): FoldedEntry[] {
  const results: FoldedEntry[] = []

  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue
    const segments = [key]
    let current: JsonValue = value

    while (
      segments.length - 1 < maxDepth
      && typeof current === 'object'
      && current !== null
      && !Array.isArray(current)
    ) {
      const innerKeys = Object.keys(current)
      if (innerKeys.length !== 1) break
      segments.push(innerKeys[0]!)
      current = (current as JsonObject)[innerKeys[0]!]!
    }

    results.push({ path: segments.join('.'), value: current })
  }

  return results
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
pnpm vitest run src/__tests__/folding.test.ts
```

Expected: ALL PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/format/encode/folding.ts packages/core/src/__tests__/folding.test.ts
git commit -m "feat: add key folding for dotted path compression"
```

---

## Task 7: Main Encoder

**Files:**
- Create: `packages/core/src/format/encode/encoders.ts`
- Test: `packages/core/src/__tests__/encode.test.ts`

- [ ] **Step 1: Write failing tests**

Create `SLIM/packages/core/src/__tests__/encode.test.ts`:
```typescript
import { describe, expect, it } from 'vitest'
import { encodeToSlim, encodeToSlimLines } from '../format/encode/encoders.ts'

describe('encodeToSlim', () => {
  describe('primitives', () => {
    it('encodes null', () => {
      expect(encodeToSlim(null)).toBe('null')
    })
    it('encodes boolean', () => {
      expect(encodeToSlim(true)).toBe('true')
    })
    it('encodes number', () => {
      expect(encodeToSlim(42)).toBe('42')
    })
    it('encodes string', () => {
      expect(encodeToSlim('hello')).toBe('hello')
    })
    it('encodes string that looks like literal', () => {
      expect(encodeToSlim('null')).toBe('"null"')
    })
  })

  describe('objects', () => {
    it('encodes flat object', () => {
      const result = encodeToSlim({ name: 'Leo', age: 30 })
      expect(result).toBe('name: Leo\nage: 30')
    })

    it('encodes nested object', () => {
      const result = encodeToSlim({ user: { name: 'Leo', age: 30 } })
      expect(result).toBe('user:\n  name: Leo\n  age: 30')
    })

    it('encodes deeply nested object', () => {
      const result = encodeToSlim({ a: { b: { c: 1, d: 2 } } })
      expect(result).toBe('a:\n  b:\n    c: 1\n    d: 2')
    })
  })

  describe('simple arrays', () => {
    it('encodes array of primitives inline', () => {
      const result = encodeToSlim({ tags: ['a', 'b', 'c'] })
      expect(result).toBe('tags[3]: a, b, c')
    })

    it('encodes array of numbers', () => {
      const result = encodeToSlim({ nums: [1, 2, 3] })
      expect(result).toBe('nums[3]: 1, 2, 3')
    })
  })

  describe('tabular arrays', () => {
    it('encodes uniform object arrays as tabular', () => {
      const result = encodeToSlim({
        items: [
          { id: 1, name: 'Alpha', price: 100 },
          { id: 2, name: 'Beta', price: 200 },
        ],
      })
      expect(result).toBe(
        'items[2]{id,name,price}:\n'
        + '  - 1, Alpha, 100\n'
        + '  - 2, Beta, 200',
      )
    })

    it('handles tabular arrays with quoted values', () => {
      const result = encodeToSlim({
        items: [
          { name: 'Hello, World', value: 10 },
        ],
      })
      expect(result).toBe(
        'items[1]{name,value}:\n'
        + '  - "Hello, World", 10',
      )
    })
  })

  describe('directives', () => {
    it('prepends directives when provided', () => {
      const result = encodeToSlim(
        { name: 'Leo' },
        { directives: { context: { tenant: 'store_alpha' } } },
      )
      expect(result).toBe('@context tenant=store_alpha\n\nname: Leo')
    })

    it('prepends multiple directives', () => {
      const result = encodeToSlim(
        { name: 'Leo' },
        {
          directives: {
            context: { tenant: 'store_alpha' },
            budget: { tokens: 2000 },
          },
        },
      )
      expect(result).toBe('@context tenant=store_alpha\n@budget tokens=2000\n\nname: Leo')
    })
  })

  describe('key folding', () => {
    it('folds single-key chains when enabled', () => {
      const result = encodeToSlim(
        { ventas: { hoy: { total: 1250000 } } },
        { keyFolding: 'safe' },
      )
      expect(result).toBe('ventas.hoy.total: 1250000')
    })

    it('does not fold when disabled', () => {
      const result = encodeToSlim(
        { ventas: { hoy: { total: 1250000 } } },
        { keyFolding: 'off' },
      )
      expect(result).toBe('ventas:\n  hoy:\n    total: 1250000')
    })
  })

  describe('mixed complex data', () => {
    it('encodes retail-domain data', () => {
      const data = {
        context: { task: 'Ventas', location: 'Store Alpha' },
        catalog: [
          { id: 1, nombre: 'Burger Classic', precio: 8500 },
          { id: 2, nombre: 'Sport Shoes', precio: 6200 },
        ],
        totales: { ventas: 1250000, tickets: 87 },
      }
      const result = encodeToSlim(data)
      expect(result).toBe(
        'context:\n'
        + '  task: Ventas\n'
        + '  location: Store Alpha\n'
        + 'catalog[2]{id,nombre,precio}:\n'
        + '  - 1, Burger Classic, 8500\n'
        + '  - 2, Sport Shoes, 6200\n'
        + 'totales:\n'
        + '  ventas: 1250000\n'
        + '  tickets: 87',
      )
    })
  })
})

describe('encodeToSlimLines', () => {
  it('yields lines one at a time', () => {
    const lines = [...encodeToSlimLines({ a: 1, b: 2 })]
    expect(lines).toEqual(['a: 1', 'b: 2'])
  })

  it('yields directive lines first', () => {
    const lines = [...encodeToSlimLines({ a: 1 }, { directives: { context: { env: 'prod' } } })]
    expect(lines).toEqual(['@context env=prod', '', 'a: 1'])
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
pnpm vitest run src/__tests__/encode.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement encoders.ts**

Create `SLIM/packages/core/src/format/encode/encoders.ts`:
```typescript
import type { EncodeOptions, JsonArray, JsonObject, JsonPrimitive, JsonValue, ResolvedEncodeOptions } from '../../types.ts'
import { resolveEncodeOptions } from '../../constants.ts'
import { encodePrimitive, encodeKey, encodeAndJoinPrimitives, formatArrayHeader } from './primitives.ts'
import { normalizeValue } from './normalize.ts'
import { applyReplacer } from './replacer.ts'
import { foldKeys, shouldFold } from './folding.ts'
import { emitDirectives } from '../directives/emitter.ts'

export function encodeToSlim(input: unknown, options?: EncodeOptions): string {
  const lines = [...encodeToSlimLines(input, options)]
  return lines.join('\n')
}

export function* encodeToSlimLines(input: unknown, options?: EncodeOptions): Iterable<string> {
  const resolved = resolveEncodeOptions(options)
  const normalized = normalizeValue(input)
  const value = applyReplacer('', normalized, resolved.replacer) ?? null

  // Emit directives first
  if (resolved.directives) {
    const directiveLines = emitDirectives(resolved.directives)
    if (directiveLines.length > 0) {
      for (const line of directiveLines) {
        yield line
      }
      yield '' // blank line separator
    }
  }

  yield* encodeValue(value, 0, resolved)
}

function* encodeValue(value: JsonValue, depth: number, options: ResolvedEncodeOptions): Generator<string> {
  if (value === null || typeof value !== 'object') {
    yield encodePrimitive(value as JsonPrimitive, options.delimiter)
    return
  }

  if (Array.isArray(value)) {
    // Standalone array (not under a key) — encode as list items
    for (const item of value) {
      const indent = ' '.repeat(depth * options.indent)
      if (item === null || typeof item !== 'object') {
        yield `${indent}- ${encodePrimitive(item as JsonPrimitive, options.delimiter)}`
      }
      else {
        yield `${indent}-`
        yield* encodeValue(item, depth + 1, options)
      }
    }
    return
  }

  // Object
  const obj = value as JsonObject

  if (options.keyFolding === 'safe') {
    const folded = foldKeys(obj, options.flattenDepth)
    for (const entry of folded) {
      yield* encodeKeyValue(entry.path, entry.value, depth, options)
    }
  }
  else {
    for (const [key, val] of Object.entries(obj)) {
      if (val === undefined) continue
      yield* encodeKeyValue(key, val, depth, options)
    }
  }
}

function* encodeKeyValue(key: string, value: JsonValue, depth: number, options: ResolvedEncodeOptions): Generator<string> {
  const indent = ' '.repeat(depth * options.indent)
  const encodedKey = encodeKey(key)

  // Primitive value
  if (value === null || typeof value !== 'object') {
    yield `${indent}${encodedKey}: ${encodePrimitive(value as JsonPrimitive, options.delimiter)}`
    return
  }

  // Array value
  if (Array.isArray(value)) {
    const arr = value as JsonArray

    if (arr.length === 0) {
      yield `${indent}${encodedKey}[0]:`
      return
    }

    // Check if all items are primitives → inline
    if (arr.every(item => item === null || typeof item !== 'object')) {
      yield `${indent}${encodedKey}${formatArrayHeader(arr.length)}: ${encodeAndJoinPrimitives(arr as JsonPrimitive[], options.delimiter)}`
      return
    }

    // Check if all items are uniform objects → tabular
    const fields = getUniformFields(arr)
    if (fields) {
      yield `${indent}${encodedKey}${formatArrayHeader(arr.length, fields)}:`
      for (const item of arr) {
        const obj = item as JsonObject
        const values = fields.map(f => obj[f] ?? null) as JsonPrimitive[]
        yield `${indent}${' '.repeat(options.indent)}- ${encodeAndJoinPrimitives(values, options.delimiter)}`
      }
      return
    }

    // Mixed array — use list markers
    yield `${indent}${encodedKey}[${arr.length}]:`
    for (const item of arr) {
      if (item === null || typeof item !== 'object') {
        yield `${indent}${' '.repeat(options.indent)}- ${encodePrimitive(item as JsonPrimitive, options.delimiter)}`
      }
      else {
        yield `${indent}${' '.repeat(options.indent)}-`
        yield* encodeValue(item, depth + 2, options)
      }
    }
    return
  }

  // Nested object
  yield `${indent}${encodedKey}:`
  yield* encodeValue(value, depth + 1, options)
}

function getUniformFields(arr: JsonArray): string[] | null {
  if (arr.length === 0) return null

  // All items must be objects with same keys, all values must be primitives
  let fields: string[] | null = null

  for (const item of arr) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return null

    const keys = Object.keys(item)
    if (fields === null) {
      fields = keys
    }
    else {
      if (keys.length !== fields.length || !keys.every((k, i) => k === fields![i])) {
        return null
      }
    }

    // All values must be primitives
    for (const val of Object.values(item)) {
      if (typeof val === 'object' && val !== null) return null
    }
  }

  return fields
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
pnpm vitest run src/__tests__/encode.test.ts
```

Expected: ALL PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/format/encode/encoders.ts packages/core/src/__tests__/encode.test.ts
git commit -m "feat: add main SLIM encoder with tabular arrays, folding, and directives"
```

---

## Task 8: Decoder — Scanner and Parser

**Files:**
- Create: `packages/core/src/format/decode/scanner.ts`
- Create: `packages/core/src/format/decode/parser.ts`
- Test: `packages/core/src/__tests__/decode-scanner.test.ts`

- [ ] **Step 1: Write failing tests**

Create `SLIM/packages/core/src/__tests__/decode-scanner.test.ts`:
```typescript
import { describe, expect, it } from 'vitest'
import { scanLine, getIndentLevel } from '../format/decode/scanner.ts'
import { parseArrayHeader, parseDelimitedValues } from '../format/decode/parser.ts'

describe('getIndentLevel', () => {
  it('returns 0 for no indent', () => {
    expect(getIndentLevel('hello', 2)).toBe(0)
  })
  it('returns 1 for 2-space indent', () => {
    expect(getIndentLevel('  hello', 2)).toBe(1)
  })
  it('returns 2 for 4-space indent', () => {
    expect(getIndentLevel('    hello', 2)).toBe(2)
  })
})

describe('scanLine', () => {
  it('scans key: value pair', () => {
    const result = scanLine('name: Leo', 2)
    expect(result).toEqual({ type: 'keyValue', depth: 0, key: 'name', value: 'Leo' })
  })

  it('scans key with nested object (key only)', () => {
    const result = scanLine('user:', 2)
    expect(result).toEqual({ type: 'keyOnly', depth: 0, key: 'user' })
  })

  it('scans indented key: value', () => {
    const result = scanLine('  name: Leo', 2)
    expect(result).toEqual({ type: 'keyValue', depth: 1, key: 'name', value: 'Leo' })
  })

  it('scans array header with count', () => {
    const result = scanLine('tags[3]: a, b, c', 2)
    expect(result).toEqual({ type: 'arrayInline', depth: 0, key: 'tags', count: 3, fields: undefined, value: 'a, b, c' })
  })

  it('scans tabular array header', () => {
    const result = scanLine('items[2]{id,name,price}:', 2)
    expect(result).toEqual({ type: 'arrayHeader', depth: 0, key: 'items', count: 2, fields: ['id', 'name', 'price'] })
  })

  it('scans list marker with value', () => {
    const result = scanLine('  - hello', 2)
    expect(result).toEqual({ type: 'listItem', depth: 1, value: 'hello' })
  })

  it('scans list marker without value', () => {
    const result = scanLine('  -', 2)
    expect(result).toEqual({ type: 'listMarker', depth: 1 })
  })

  it('scans empty line', () => {
    const result = scanLine('', 2)
    expect(result).toEqual({ type: 'empty' })
  })

  it('scans directive line', () => {
    const result = scanLine('@context tenant=store_alpha', 2)
    expect(result).toEqual({ type: 'directive', raw: '@context tenant=store_alpha' })
  })
})

describe('parseArrayHeader', () => {
  it('parses [N]', () => {
    expect(parseArrayHeader('[3]')).toEqual({ count: 3, fields: undefined })
  })
  it('parses [N]{fields}', () => {
    expect(parseArrayHeader('[2]{id,name}')).toEqual({ count: 2, fields: ['id', 'name'] })
  })
  it('returns null for invalid', () => {
    expect(parseArrayHeader('hello')).toBeNull()
  })
})

describe('parseDelimitedValues', () => {
  it('splits comma-delimited values', () => {
    expect(parseDelimitedValues('a, b, c', ',')).toEqual(['a', 'b', 'c'])
  })
  it('handles quoted values with commas', () => {
    expect(parseDelimitedValues('"Hello, World", 10', ',')).toEqual(['Hello, World', '10'])
  })
  it('trims whitespace around values', () => {
    expect(parseDelimitedValues('  a ,  b  , c  ', ',')).toEqual(['a', 'b', 'c'])
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
pnpm vitest run src/__tests__/decode-scanner.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement scanner.ts**

Create `SLIM/packages/core/src/format/decode/scanner.ts`:
```typescript
import { DIRECTIVE_PREFIX, LIST_MARKER } from '../../constants.ts'

export type ScannedLine =
  | { type: 'empty' }
  | { type: 'directive'; raw: string }
  | { type: 'keyValue'; depth: number; key: string; value: string }
  | { type: 'keyOnly'; depth: number; key: string }
  | { type: 'arrayInline'; depth: number; key: string; count: number; fields: string[] | undefined; value: string }
  | { type: 'arrayHeader'; depth: number; key: string; count: number; fields: string[] }
  | { type: 'listItem'; depth: number; value: string }
  | { type: 'listMarker'; depth: number }

export function getIndentLevel(line: string, indent: number): number {
  let spaces = 0
  for (const ch of line) {
    if (ch === ' ') spaces++
    else break
  }
  return Math.floor(spaces / indent)
}

const ARRAY_HEADER_RE = /^(\[(\d+)\])(\{([^}]+)\})?$/

export function scanLine(line: string, indent: number): ScannedLine {
  if (line.trim() === '') return { type: 'empty' }

  if (line.startsWith(DIRECTIVE_PREFIX)) {
    return { type: 'directive', raw: line }
  }

  const depth = getIndentLevel(line, indent)
  const content = line.trimStart()

  // List item: "- value" or bare "-"
  if (content === '-') {
    return { type: 'listMarker', depth }
  }
  if (content.startsWith(LIST_MARKER)) {
    return { type: 'listItem', depth, value: content.slice(2) }
  }

  // Find key and what follows
  // Handle quoted keys
  let key: string
  let rest: string

  if (content.startsWith('"')) {
    const endQuote = findClosingQuote(content, 1)
    if (endQuote === -1) {
      return { type: 'keyValue', depth, key: content, value: '' }
    }
    key = content.slice(1, endQuote)
    rest = content.slice(endQuote + 1)
  }
  else {
    // Find first colon or bracket
    const colonIdx = findKeyEnd(content)
    if (colonIdx === -1) {
      return { type: 'keyValue', depth, key: content, value: '' }
    }
    key = content.slice(0, colonIdx)
    rest = content.slice(colonIdx)
  }

  // Check for array header: key[N]{fields}: or key[N]: value
  const bracketIdx = rest.indexOf('[')
  if (bracketIdx === 0 || (bracketIdx === -1 && rest.startsWith('['))) {
    // rest starts with [ — this is an array notation on the key
  }

  if (key.includes('[')) {
    const bracketStart = key.indexOf('[')
    const actualKey = key.slice(0, bracketStart)
    const headerStr = key.slice(bracketStart) + rest.split(':')[0]!

    const match = headerStr?.match(ARRAY_HEADER_RE)
    if (match) {
      const count = Number(match[2])
      const fields = match[4]?.split(',')
      const afterColon = rest.slice(rest.indexOf(':') + 1).trim()

      if (fields && fields.length > 0) {
        if (afterColon) {
          return { type: 'arrayInline', depth, key: actualKey, count, fields, value: afterColon }
        }
        return { type: 'arrayHeader', depth, key: actualKey, count, fields }
      }

      if (afterColon) {
        return { type: 'arrayInline', depth, key: actualKey, count, fields: undefined, value: afterColon }
      }

      return { type: 'arrayHeader', depth, key: actualKey, count, fields: [] }
    }
  }

  // Regular key: value or key:
  if (rest.startsWith(':')) {
    const value = rest.slice(1).trim()
    if (value === '') {
      return { type: 'keyOnly', depth, key }
    }

    // Check if key had array brackets
    return { type: 'keyValue', depth, key, value }
  }

  return { type: 'keyValue', depth, key: content, value: '' }
}

function findClosingQuote(str: string, start: number): number {
  for (let i = start; i < str.length; i++) {
    if (str[i] === '\\') { i++; continue }
    if (str[i] === '"') return i
  }
  return -1
}

function findKeyEnd(content: string): number {
  for (let i = 0; i < content.length; i++) {
    if (content[i] === ':' || content[i] === '[') return i
  }
  return -1
}
```

- [ ] **Step 4: Implement parser.ts**

Create `SLIM/packages/core/src/format/decode/parser.ts`:
```typescript
import { unescapeString } from '../shared/string-utils.ts'

export interface ArrayHeaderInfo {
  count: number
  fields: string[] | undefined
}

const HEADER_RE = /^\[(\d+)\](?:\{([^}]+)\})?$/

export function parseArrayHeader(header: string): ArrayHeaderInfo | null {
  const match = header.match(HEADER_RE)
  if (!match) return null

  const count = Number(match[1])
  const fields = match[2]?.split(',')

  return { count, fields }
}

export function parseDelimitedValues(input: string, delimiter: string): string[] {
  const values: string[] = []
  let current = ''
  let inQuote = false
  let i = 0

  while (i < input.length) {
    const ch = input[i]!

    if (inQuote) {
      if (ch === '\\' && i + 1 < input.length) {
        current += ch + input[i + 1]!
        i += 2
        continue
      }
      if (ch === '"') {
        inQuote = false
        i++
        continue
      }
      current += ch
      i++
      continue
    }

    if (ch === '"') {
      inQuote = true
      i++
      continue
    }

    if (ch === delimiter) {
      values.push(current.trim())
      current = ''
      i++
      // Skip space after comma
      if (delimiter === ',' && i < input.length && input[i] === ' ') {
        i++
      }
      continue
    }

    current += ch
    i++
  }

  values.push(current.trim())
  return values.map(v => unescapeString(v))
}
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
pnpm vitest run src/__tests__/decode-scanner.test.ts
```

Expected: ALL PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/core/src/format/decode/scanner.ts packages/core/src/format/decode/parser.ts packages/core/src/__tests__/decode-scanner.test.ts
git commit -m "feat: add SLIM decoder scanner and parser"
```

---

## Task 9: Decoder — Event Builder, Expand, Validation

**Files:**
- Create: `packages/core/src/format/decode/event-builder.ts`
- Create: `packages/core/src/format/decode/expand.ts`
- Create: `packages/core/src/format/decode/validation.ts`
- Create: `packages/core/src/format/decode/decoders.ts`
- Test: `packages/core/src/__tests__/decode.test.ts`

- [ ] **Step 1: Write failing tests**

Create `SLIM/packages/core/src/__tests__/decode.test.ts`:
```typescript
import { describe, expect, it } from 'vitest'
import { decodeSlim } from '../format/decode/decoders.ts'

describe('decodeSlim', () => {
  describe('primitives', () => {
    it('decodes null', () => {
      expect(decodeSlim('null')).toEqual({ value: null, directives: {} })
    })
    it('decodes boolean', () => {
      expect(decodeSlim('true')).toEqual({ value: true, directives: {} })
    })
    it('decodes number', () => {
      expect(decodeSlim('42')).toEqual({ value: 42, directives: {} })
    })
    it('decodes string', () => {
      expect(decodeSlim('hello')).toEqual({ value: 'hello', directives: {} })
    })
    it('decodes quoted string', () => {
      expect(decodeSlim('"null"')).toEqual({ value: 'null', directives: {} })
    })
  })

  describe('objects', () => {
    it('decodes flat object', () => {
      const result = decodeSlim('name: Leo\nage: 30')
      expect(result.value).toEqual({ name: 'Leo', age: 30 })
    })

    it('decodes nested object', () => {
      const result = decodeSlim('user:\n  name: Leo\n  age: 30')
      expect(result.value).toEqual({ user: { name: 'Leo', age: 30 } })
    })

    it('decodes deeply nested object', () => {
      const result = decodeSlim('a:\n  b:\n    c: 1\n    d: 2')
      expect(result.value).toEqual({ a: { b: { c: 1, d: 2 } } })
    })
  })

  describe('simple arrays', () => {
    it('decodes inline array', () => {
      const result = decodeSlim('tags[3]: a, b, c')
      expect(result.value).toEqual({ tags: ['a', 'b', 'c'] })
    })

    it('decodes inline number array', () => {
      const result = decodeSlim('nums[3]: 1, 2, 3')
      expect(result.value).toEqual({ nums: [1, 2, 3] })
    })
  })

  describe('tabular arrays', () => {
    it('decodes tabular array', () => {
      const input = 'items[2]{id,name,price}:\n  - 1, Alpha, 100\n  - 2, Beta, 200'
      const result = decodeSlim(input)
      expect(result.value).toEqual({
        items: [
          { id: 1, name: 'Alpha', price: 100 },
          { id: 2, name: 'Beta', price: 200 },
        ],
      })
    })

    it('decodes tabular array with quoted values', () => {
      const input = 'items[1]{name,value}:\n  - "Hello, World", 10'
      const result = decodeSlim(input)
      expect(result.value).toEqual({
        items: [{ name: 'Hello, World', value: 10 }],
      })
    })
  })

  describe('directives', () => {
    it('parses directives from input', () => {
      const input = '@context tenant=store_alpha\n\nname: Leo'
      const result = decodeSlim(input)
      expect(result.directives).toEqual({ context: { tenant: 'store_alpha' } })
      expect(result.value).toEqual({ name: 'Leo' })
    })

    it('parses multiple directives', () => {
      const input = '@context tenant=store_alpha\n@budget tokens=2000\n\nname: Leo'
      const result = decodeSlim(input)
      expect(result.directives).toEqual({
        context: { tenant: 'store_alpha' },
        budget: { tokens: 2000 },
      })
    })
  })

  describe('path expansion', () => {
    it('expands dotted keys when enabled', () => {
      const input = 'ventas.hoy.total: 1250000'
      const result = decodeSlim(input, { expandPaths: 'safe' })
      expect(result.value).toEqual({ ventas: { hoy: { total: 1250000 } } })
    })

    it('keeps dotted keys flat when disabled', () => {
      const input = 'ventas.hoy.total: 1250000'
      const result = decodeSlim(input, { expandPaths: 'off' })
      expect(result.value).toEqual({ 'ventas.hoy.total': 1250000 })
    })
  })

  describe('complex data', () => {
    it('decodes retail-domain data', () => {
      const input = [
        'context:',
        '  task: Ventas',
        '  location: Store Alpha',
        'catalog[2]{id,nombre,precio}:',
        '  - 1, Burger Classic, 8500',
        '  - 2, Sport Shoes, 6200',
        'totales:',
        '  ventas: 1250000',
        '  tickets: 87',
      ].join('\n')

      const result = decodeSlim(input)
      expect(result.value).toEqual({
        context: { task: 'Ventas', location: 'Store Alpha' },
        catalog: [
          { id: 1, nombre: 'Burger Classic', precio: 8500 },
          { id: 2, nombre: 'Sport Shoes', precio: 6200 },
        ],
        totales: { ventas: 1250000, tickets: 87 },
      })
    })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
pnpm vitest run src/__tests__/decode.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement expand.ts**

Create `SLIM/packages/core/src/format/decode/expand.ts`:
```typescript
import type { JsonObject, JsonValue } from '../../types.ts'

export function expandPaths(obj: JsonObject): JsonObject {
  const result: JsonObject = {}

  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue

    if (key.includes('.')) {
      const segments = key.split('.')
      let current = result
      for (let i = 0; i < segments.length - 1; i++) {
        const seg = segments[i]!
        if (!(seg in current) || typeof current[seg] !== 'object' || current[seg] === null || Array.isArray(current[seg])) {
          current[seg] = {}
        }
        current = current[seg] as JsonObject
      }
      current[segments[segments.length - 1]!] = value
    }
    else {
      result[key] = value
    }
  }

  return result
}
```

- [ ] **Step 4: Implement validation.ts**

Create `SLIM/packages/core/src/format/decode/validation.ts`:
```typescript
export function validateArrayCount(expected: number, actual: number, key: string): void {
  if (expected !== actual) {
    throw new Error(`Array "${key}" declared ${expected} items but found ${actual}`)
  }
}
```

- [ ] **Step 5: Implement event-builder.ts**

Create `SLIM/packages/core/src/format/decode/event-builder.ts`:
```typescript
import type { JsonValue, JsonPrimitive } from '../../types.ts'
import { parseLiteral } from '../shared/literal-utils.ts'
import { unescapeString } from '../shared/string-utils.ts'

export function parseValueString(raw: string): JsonPrimitive {
  const trimmed = raw.trim()

  // Quoted string
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return unescapeString(trimmed.slice(1, -1))
  }

  // Try literal (null, true, false, number)
  const literal = parseLiteral(trimmed)
  if (literal !== undefined) return literal as JsonPrimitive

  // null special case (parseLiteral returns null for "null" which is === undefined check issue)
  if (trimmed === 'null') return null

  // Plain string
  return trimmed
}
```

- [ ] **Step 6: Implement decoders.ts**

Create `SLIM/packages/core/src/format/decode/decoders.ts`:
```typescript
import type { DecodeOptions, DecodeResult, JsonObject, JsonPrimitive, JsonValue, SlimDirectives } from '../../types.ts'
import { resolveDecodeOptions } from '../../constants.ts'
import { scanLine } from './scanner.ts'
import { parseDelimitedValues } from './parser.ts'
import { parseValueString } from './event-builder.ts'
import { expandPaths } from './expand.ts'
import { validateArrayCount } from './validation.ts'
import { parseAllDirectives } from '../directives/parser.ts'

export function decodeSlim(input: string, options?: DecodeOptions): DecodeResult {
  const resolved = resolveDecodeOptions(options)
  const lines = input.split('\n')

  // Extract directive lines
  const directiveLines: string[] = []
  let dataStart = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    if (line.startsWith('@')) {
      directiveLines.push(line)
      dataStart = i + 1
    }
    else if (line.trim() === '' && directiveLines.length > 0) {
      dataStart = i + 1
      break
    }
    else {
      break
    }
  }

  const directives: SlimDirectives = resolved.parseDirectives
    ? parseAllDirectives(directiveLines)
    : {}

  const dataLines = lines.slice(dataStart)

  // Remove trailing empty lines
  while (dataLines.length > 0 && dataLines[dataLines.length - 1]!.trim() === '') {
    dataLines.pop()
  }

  if (dataLines.length === 0) {
    return { value: null, directives }
  }

  // Single line — could be primitive or single key:value
  if (dataLines.length === 1) {
    const scanned = scanLine(dataLines[0]!, resolved.indent)
    if (scanned.type === 'keyValue') {
      let obj: JsonObject = { [scanned.key]: parseValueString(scanned.value) }
      if (resolved.expandPaths === 'safe') obj = expandPaths(obj)
      return { value: obj, directives }
    }
    if (scanned.type === 'arrayInline') {
      const values = parseDelimitedValues(scanned.value, ',').map(v => parseValueString(v))
      if (resolved.strict) validateArrayCount(scanned.count, values.length, scanned.key)
      const obj: JsonObject = { [scanned.key]: values }
      return { value: obj, directives }
    }
    // Bare primitive
    const value = parseValueString(dataLines[0]!)
    return { value, directives }
  }

  // Multi-line: parse as object
  const cursor = { lines: dataLines, pos: 0 }
  let value: JsonValue = parseObject(cursor, 0, resolved)

  if (resolved.expandPaths === 'safe' && typeof value === 'object' && value !== null && !Array.isArray(value)) {
    value = expandPaths(value as JsonObject)
  }

  return { value, directives }
}

interface LineCursor {
  lines: string[]
  pos: number
}

function parseObject(cursor: LineCursor, depth: number, options: ReturnType<typeof resolveDecodeOptions>): JsonObject {
  const result: JsonObject = {}

  while (cursor.pos < cursor.lines.length) {
    const line = cursor.lines[cursor.pos]!
    if (line.trim() === '') { cursor.pos++; continue }

    const scanned = scanLine(line, options.indent)

    if (scanned.type === 'empty') { cursor.pos++; continue }

    // If we're at a lower depth, we've exited this object
    if ('depth' in scanned && scanned.depth < depth) break

    if (scanned.type === 'keyValue' && scanned.depth === depth) {
      result[scanned.key] = parseValueString(scanned.value)
      cursor.pos++
    }
    else if (scanned.type === 'keyOnly' && scanned.depth === depth) {
      cursor.pos++
      result[scanned.key] = parseObject(cursor, depth + 1, options)
    }
    else if (scanned.type === 'arrayInline' && scanned.depth === depth) {
      const values = parseDelimitedValues(scanned.value, ',').map(v => parseValueString(v))
      if (options.strict) validateArrayCount(scanned.count, values.length, scanned.key)
      result[scanned.key] = values
      cursor.pos++
    }
    else if (scanned.type === 'arrayHeader' && scanned.depth === depth) {
      cursor.pos++
      const items = parseArrayRows(cursor, depth + 1, scanned.fields, scanned.count, scanned.key, options)
      result[scanned.key] = items
    }
    else {
      // Unexpected depth — break out
      break
    }
  }

  return result
}

function parseArrayRows(
  cursor: LineCursor,
  depth: number,
  fields: string[],
  expectedCount: number,
  key: string,
  options: ReturnType<typeof resolveDecodeOptions>,
): JsonValue[] {
  const items: JsonValue[] = []

  while (cursor.pos < cursor.lines.length) {
    const line = cursor.lines[cursor.pos]!
    if (line.trim() === '') { cursor.pos++; continue }

    const scanned = scanLine(line, options.indent)

    if ('depth' in scanned && scanned.depth < depth) break

    if (scanned.type === 'listItem' && scanned.depth === depth) {
      if (fields.length > 0) {
        // Tabular row — parse delimited values into object
        const values = parseDelimitedValues(scanned.value, ',')
        const obj: JsonObject = {}
        for (let i = 0; i < fields.length; i++) {
          obj[fields[i]!] = parseValueString(values[i] ?? 'null')
        }
        items.push(obj)
      }
      else {
        // Simple list item
        items.push(parseValueString(scanned.value))
      }
      cursor.pos++
    }
    else if (scanned.type === 'listMarker' && scanned.depth === depth) {
      cursor.pos++
      items.push(parseObject(cursor, depth + 1, options))
    }
    else {
      break
    }
  }

  if (options.strict) validateArrayCount(expectedCount, items.length, key)

  return items
}
```

- [ ] **Step 7: Run tests to verify they pass**

```bash
pnpm vitest run src/__tests__/decode.test.ts
```

Expected: ALL PASS.

- [ ] **Step 8: Commit**

```bash
git add packages/core/src/format/decode/ packages/core/src/__tests__/decode.test.ts
git commit -m "feat: add SLIM decoder with directive parsing, tabular arrays, and path expansion"
```

---

## Task 10: Round-Trip Tests and Public API

**Files:**
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/src/__tests__/round-trip.test.ts`

- [ ] **Step 1: Write failing round-trip tests**

Create `SLIM/packages/core/src/__tests__/round-trip.test.ts`:
```typescript
import { describe, expect, it } from 'vitest'
import { encode, decode } from '../index.ts'

describe('round-trip: encode → decode', () => {
  const cases = [
    { name: 'flat object', data: { name: 'Leo', age: 30, active: true } },
    { name: 'nested object', data: { user: { name: 'Leo', profile: { city: 'Buenos Aires' } } } },
    { name: 'primitive array', data: { tags: ['alpha', 'beta', 'gamma'] } },
    { name: 'number array', data: { scores: [100, 200, 300] } },
    {
      name: 'tabular array',
      data: {
        items: [
          { id: 1, name: 'Alpha', price: 100 },
          { id: 2, name: 'Beta', price: 200 },
          { id: 3, name: 'Gamma', price: 300 },
        ],
      },
    },
    { name: 'null values', data: { a: null, b: 'hello', c: null } },
    { name: 'boolean values', data: { yes: true, no: false } },
    { name: 'empty object', data: {} },
  ]

  for (const { name, data } of cases) {
    it(`round-trips ${name}`, () => {
      const encoded = encode(data)
      const decoded = decode(encoded)
      expect(decoded).toEqual(data)
    })
  }
})

describe('round-trip: encode with directives → decode', () => {
  it('preserves directives through round-trip', () => {
    const data = { name: 'Leo' }
    const opts = { directives: { context: { tenant: 'store_alpha', env: 'prod' } } }
    const encoded = encode(data, opts)
    const result = decode(encoded)
    // decode returns DecodeResult with value and directives
    expect(result).toEqual(data)
  })
})

describe('round-trip with key folding + expand', () => {
  it('folds on encode and expands on decode', () => {
    const data = { ventas: { hoy: { total: 1250000, tickets: 87 } } }
    const encoded = encode(data, { keyFolding: 'safe' })
    expect(encoded).toContain('ventas.hoy')
    const decoded = decode(encoded, { expandPaths: 'safe' })
    expect(decoded).toEqual(data)
  })
})

describe('retail domain round-trip', () => {
  it('round-trips full retail dataset', () => {
    const data = {
      store: { nombre: 'Store Alpha Central', tipo: 'Retail' },
      catalog: [
        { id: 1, nombre: 'Burger Classic', precio: 8500, categoria: 'Main Items' },
        { id: 2, nombre: 'Sport Shoes', precio: 6200, categoria: 'Footwear' },
        { id: 3, nombre: 'Basic T-Shirt', precio: 4500, categoria: 'Apparel' },
      ],
      ventas: {
        total: 1250000,
        tickets: 87,
        promedio: 14367.81,
      },
      top: [
        { articulo: 'Burger Classic', cantidad: 34, monto: 289000 },
        { articulo: 'Running Shoes', cantidad: 28, monto: 252000 },
      ],
    }

    const encoded = encode(data)
    const decoded = decode(encoded)
    expect(decoded).toEqual(data)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
pnpm vitest run src/__tests__/round-trip.test.ts
```

Expected: FAIL — `encode` and `decode` not exported from index.

- [ ] **Step 3: Update index.ts with full public API**

Replace `SLIM/packages/core/src/index.ts` with:
```typescript
import type { DecodeOptions, EncodeOptions, JsonValue } from './types.ts'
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

export function decodeWithDirectives(input: string, options?: DecodeOptions) {
  return decodeSlim(input, options)
}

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
} from './types.ts'

export { DEFAULT_DELIMITER, DELIMITERS } from './constants.ts'
```

- [ ] **Step 4: Run all tests**

```bash
cd /Users/leoalvarez/Desarrollo/GitRepoNuevo/SLIM/packages/core
pnpm vitest run
```

Expected: ALL PASS across all test files.

- [ ] **Step 5: Run build**

```bash
cd /Users/leoalvarez/Desarrollo/GitRepoNuevo/SLIM
pnpm run build
```

Expected: Clean build.

- [ ] **Step 6: Commit**

```bash
git add packages/core/src/index.ts packages/core/src/__tests__/round-trip.test.ts
git commit -m "feat: complete Phase 1 — SLIM format with encode, decode, directives, and round-trip tests"
```

---

## Summary

| Task | What it builds | Tests |
|------|---------------|-------|
| 1 | Monorepo scaffold | Build verification |
| 2 | Types + Constants | Build verification |
| 3 | Shared utilities | ~20 tests |
| 4 | Directives parser/emitter | ~12 tests |
| 5 | Primitive encoding + normalization | ~18 tests |
| 6 | Key folding | ~8 tests |
| 7 | Main encoder | ~15 tests |
| 8 | Scanner + parser | ~15 tests |
| 9 | Full decoder | ~14 tests |
| 10 | Public API + round-trip | ~12 tests |

**Total: ~114 tests covering encode, decode, directives, folding, normalization, and round-trip.**
