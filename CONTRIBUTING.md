# Contributing to SLIM

Thank you for your interest in contributing!  
SLIM is an open source project by [Leonardo Alvarez](https://github.com/alvarezleonardo/SLIM), licensed under MIT.

---

## Local Setup

**Requirements:** Node.js 20+, pnpm 10+, Python 3.10+

```bash
# Clone the repo
git clone https://github.com/alvarezleonardo/SLIM.git
cd SLIM

# Install TypeScript dependencies
pnpm install

# Build all packages
pnpm run build

# Install Python SDK in editable mode
cd slim-python && pip install ".[dev]" && cd ..
```

---

## Running Tests

Always run tests before submitting a PR.

```bash
# TypeScript tests (175 tests)
pnpm run test

# Python tests (82 tests)
cd slim-python && pytest tests/ -v

# Benchmarks (optional)
cd benchmarks && pnpm benchmark:tokens
```

---

## Project Structure

```
packages/core/     — @slim-format/core (TypeScript SDK)
packages/cli/      — @slim-format/cli  (CLI tool)
packages/gemini/   — @slim-format/gemini (Gemini adapter)
slim-python/       — slim-format (Python SDK)
benchmarks/        — Token efficiency suite
dashboard/         — Chart.js results visualization
examples/          — Runnable usage examples
```

---

## Code Conventions

- **TypeScript:** 2-space indent, ES modules, Vitest for tests
- **Python:** 4-space indent, pytest, zero runtime dependencies
- **Commits:** use conventional commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`)
- **Language:** code and API in English; user-facing docs can be Spanish or English

---

## Submitting Changes

1. Fork the repository and create a feature branch
2. Make your changes with tests
3. Run the full test suite (TypeScript + Python)
4. Open a Pull Request with a clear description of what and why

---

## Reporting Bugs

Open an issue on GitHub with:
- SLIM version (`@slim-format/core` or `slim-format`)
- Minimal reproducing example
- Expected vs actual output

---

## License

By contributing, you agree your code will be released under the [MIT License](LICENSE).
