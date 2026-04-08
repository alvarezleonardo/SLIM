import { readFileSync, readdirSync } from 'node:fs'
import { join, basename } from 'node:path'
import { encode } from '@slim-format/core'
import { stringify as yamlStringify } from 'yaml'

interface BenchmarkResult {
  dataset: string
  formats: Record<string, FormatResult>
}

interface FormatResult {
  chars: number
  estimatedTokens: number
  lines: number
}

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}

function loadDatasets(): Array<{ name: string; data: unknown }> {
  const datasets: Array<{ name: string; data: unknown }> = []
  const dirs = ['retail', 'generic']

  for (const dir of dirs) {
    const dirPath = join(import.meta.dirname, '..', 'datasets', dir)
    try {
      const files = readdirSync(dirPath).filter(f => f.endsWith('.json'))
      for (const file of files) {
        const content = readFileSync(join(dirPath, file), 'utf-8')
        datasets.push({ name: `${dir}/${basename(file, '.json')}`, data: JSON.parse(content) })
      }
    } catch {
      // Directory might not exist yet
    }
  }

  return datasets
}

function benchmark(data: unknown): Record<string, FormatResult> {
  // JSON
  const json = JSON.stringify(data, null, 2)
  const jsonCompact = JSON.stringify(data)

  // YAML
  const yaml = yamlStringify(data)

  // SLIM
  const slim = encode(data)
  const slimFolded = encode(data, { keyFolding: 'safe' })

  return {
    'JSON (pretty)': { chars: json.length, estimatedTokens: estimateTokens(json), lines: json.split('\n').length },
    'JSON (compact)': { chars: jsonCompact.length, estimatedTokens: estimateTokens(jsonCompact), lines: 1 },
    'YAML': { chars: yaml.length, estimatedTokens: estimateTokens(yaml), lines: yaml.split('\n').length },
    'SLIM': { chars: slim.length, estimatedTokens: estimateTokens(slim), lines: slim.split('\n').length },
    'SLIM (folded)': { chars: slimFolded.length, estimatedTokens: estimateTokens(slimFolded), lines: slimFolded.split('\n').length },
  }
}

function run(): BenchmarkResult[] {
  const datasets = loadDatasets()
  const results: BenchmarkResult[] = []

  for (const { name, data } of datasets) {
    results.push({ dataset: name, formats: benchmark(data) })
  }

  // Print results
  console.log('\n=== SLIM Token Efficiency Benchmark ===\n')

  for (const result of results) {
    console.log(`\u{1F4CA} ${result.dataset}`)
    console.log('-'.repeat(70))
    console.log(`${'Format'.padEnd(20)} ${'Chars'.padStart(8)} ${'Tokens'.padStart(8)} ${'Lines'.padStart(6)} ${'vs JSON'.padStart(10)}`)
    console.log('-'.repeat(70))

    const jsonTokens = result.formats['JSON (pretty)']!.estimatedTokens

    for (const [format, data] of Object.entries(result.formats)) {
      const savings = ((1 - data.estimatedTokens / jsonTokens) * 100).toFixed(1)
      const savingsStr = format === 'JSON (pretty)' ? '\u2014' : `${savings}%`
      console.log(`${format.padEnd(20)} ${String(data.chars).padStart(8)} ${String(data.estimatedTokens).padStart(8)} ${String(data.lines).padStart(6)} ${savingsStr.padStart(10)}`)
    }
    console.log()
  }

  return results
}

// Export for report generator
export { run, type BenchmarkResult }

// Run if executed directly
run()
