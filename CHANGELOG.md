# Changelog

All notable changes to this project are documented in this file.

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).  
Versioning follows [Semantic Versioning](https://semver.org/).

---

## [2.0.0] — 2026-04-08

### Added

- **Python SDK** (`slim-format`) — full port of the encode/decode/schema pipeline to Python 3.10+
  - `encode(data)` → SLIM string
  - `decode(text)` / `decode_full(text)` → dict / DecodeResult
  - `SlimSchema.define()` with `strict`, `coerce`, and `partial` modes
  - Directive support: `@context`, `@budget`, `@schema`, `@priority`
  - Zero runtime dependencies
  - 82 tests covering encode, decode, round-trip, and schema validation
- **MCP server support** — Python SDK ready for Model Context Protocol integrations
- Python package published as `slim-format` on PyPI

### Changed

- Monorepo versioned to `2.0.0` across all packages

---

## [1.0.0] — 2026-04-06

### Added

- **`@slim-format/core`** — TypeScript SDK with full encode/decode/template/parse pipeline
  - Tabular array encoding: `items[N]{field1,field2}: - v1, v2`
  - Key folding: `a.b.c: value` for single-key chains
  - Directive emitter/parser: `@context`, `@budget`, `@schema`, `@priority`
  - `SlimTemplate` — template system with token budget allocation across sections
  - `SlimSchema` — field validation with strict, coerce, partial, and correct modes
  - `slimParseWithRetry` — LLM-based retry with correction prompt
  - 175 tests across encode, decode, template, schema, round-trip, directives, and shared utils
- **`@slim-format/cli`** — Command-line tool (`slim` binary) built with citty
  - `slim encode` — encode JSON input to SLIM
  - `slim decode` — decode SLIM to JSON
  - `slim validate` — validate SLIM against a schema
- **`@slim-format/gemini`** — Gemini adapter implementing `LLMClient`
  - Token counting via Gemini API
  - Structured output and streaming support
- **Benchmarks** — token efficiency suite comparing SLIM vs JSON, YAML, CSV, TOML
  - 5 real-world datasets: products, sales, inventory, ecommerce, server-logs
  - Average 50%+ token reduction vs JSON across all datasets
- **Dashboard** — interactive Chart.js visualization of benchmark results (dark mode)
- MIT License — open source, authored by Leonardo Alvarez

---

## Author

Leonardo Alvarez — [github.com/alvarezleonardo/SLIM](https://github.com/alvarezleonardo/SLIM)
