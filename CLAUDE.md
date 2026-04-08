# KODA — Knowledge-Optimized Data Architecture

## Project Overview

KODA is a token-efficient data format and complete toolkit for LLM communication. It encodes, templates, parses and validates structured data using **50%+ fewer tokens** than JSON.

**Repository:** https://github.com/leoalvarezm/KODA
**Author:** Leonardo Alvarez
**License:** MIT

## Architecture

```
koda/
├── packages/
│   ├── core/              # @koda-format/core (TypeScript)
│   │   └── src/
│   │       ├── format/    # Encode/Decode — Phase 1
│   │       │   ├── encode/    # encoders.ts, folding.ts, primitives.ts, normalize.ts, replacer.ts
│   │       │   ├── decode/    # decoders.ts, scanner.ts, parser.ts, expand.ts, validation.ts
│   │       │   ├── directives/ # emitter.ts, parser.ts, types.ts
│   │       │   └── shared/    # literal-utils.ts, string-utils.ts, validation.ts
│   │       ├── template/  # Templates with budget — Phase 2
│   │       │   ├── renderer.ts  # KodaTemplate class
│   │       │   ├── parser.ts    # @template directive parser
│   │       │   ├── slots.ts     # {{data:X}}, {{input:Y}} resolution
│   │       │   └── budget.ts    # Token allocation across sections
│   │       └── parse/     # Schema validation + retry — Phase 3
│   │           ├── schema.ts    # KodaSchema definition
│   │           ├── validator.ts # Field validation
│   │           ├── modes.ts     # strict, coerce, partial, correct
│   │           ├── coerce.ts    # Type coercion logic
│   │           └── retry.ts     # LLM-based retry with correction
│   ├── cli/               # @koda-format/cli
│   │   └── src/
│   │       └── index.ts   # Main CLI using citty framework
│   └── gemini/            # @koda-format/gemini adapter
│       └── src/
│           ├── client.ts       # Gemini integration
│           └── token-counter.ts # Token counting
├── koda-python/           # Python SDK (koda-format)
│   ├── koda/
│   │   ├── __init__.py    # re-exports: encode, decode, KodaSchema
│   │   ├── encode.py      # encode(data) → str KODA
│   │   ├── decode.py      # decode(text) → dict
│   │   ├── schema.py      # KodaSchema with strict/coerce/partial
│   │   ├── directives.py  # @context, @budget, @schema, @priority
│   │   └── _utils.py      # normalization, quoting, escaping
│   └── tests/             # 82 tests
├── benchmarks/            # Token efficiency suite
│   └── src/
│       ├── datasets/      # retail/ + generic/ JSON datasets
│       └── suites/        # token-efficiency.ts
├── dashboard/             # Chart.js visualization (index.html)
└── docs/
    ├── specs/             # Design specification
    └── plans/             # Implementation plan
```

## Tech Stack

- **TypeScript:** pnpm workspaces, tsdown (build), Vitest (test), Chart.js (dashboard)
- **Python:** setuptools, pytest, zero runtime dependencies, Python 3.10+
- **CLI:** citty framework

## Key Concepts

### KODA Format
- **Tabular arrays:** `items[N]{field1,field2}: - v1, v2` — uniform objects get compact rows
- **Key folding:** `a.b.c: value` — single-key chains flatten to dotted paths
- **Directives:** `@context`, `@budget`, `@schema`, `@priority` — metadata before data
- **Delimiters:** comma (default), tab, pipe

### Encoding Rules
- Primitives: `null`, `true`/`false`, numbers unquoted; strings quoted only when containing `:`, `"`, `\`, newlines, or matching literals
- Tabular detection: all items must be dicts with identical keys in identical order, all values primitive
- Mixed arrays: `key[N]:` + `- item` per line with nested objects using `- ` marker

### Public API (TypeScript)
```typescript
// Encode
encodeToKoda(input, options?) → string
// Options: indent, delimiter, keyFolding, flattenDepth, directives, replacer

// Decode
decodeKoda(input, options?) → { value, directives }
// Options: indent, strict, expandPaths, parseDirectives

// Template
KodaTemplate.define(templateStr) → template
template.render({ data, input }) → { text, tokenCount, truncated }

// Schema
KodaSchema.define(definition) → schema
kodaParse(response, schema, mode) → { ok, data, errors }
kodaParseWithRetry(response, schema, { llm, maxRetries, strategy }) → result
```

### Public API (Python)
```python
from koda import encode, decode, decode_full, KodaSchema

# Encode
encode(data, options=None, **kwargs) → str
# kwargs: indent, delimiter, key_folding, directives

# Decode
decode(text, options=None, **kwargs) → dict
decode_full(text, options=None) → DecodeResult(value, directives)

# Schema
schema = KodaSchema.define({...})
schema.validate(data, mode="strict") → ValidationResult(ok, data, errors)
```

## Development Commands

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm run build

# Run TypeScript tests (175 tests)
pnpm run test

# Run Python tests (82 tests)
cd koda-python && pip install ".[dev]" && pytest tests/ -v

# Run benchmarks
cd benchmarks && pnpm benchmark:tokens

# Open dashboard
open dashboard/index.html
```

## Conventions

- Language: Spanish for user-facing docs and README, English for code and API
- Formatting: 2-space indent in TypeScript, 4-space in Python
- Testing: Vitest for TypeScript, pytest for Python
- All examples use generic retail/ecommerce domain (no business-specific references)
- Benchmark datasets: `retail/` (products, sales, inventory) + `generic/` (ecommerce, server-logs)

## Git Tags

- `v1.0.0` — TypeScript SDK + CLI + Benchmarks + Dashboard
- `v2.0.0` — Added Python SDK with MCP server support
