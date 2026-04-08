import { defineCommand } from 'citty'
import { consola } from 'consola'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { encode, decode, decodeWithDirectives } from '@slim-format/core'
import type { EncodeOptions, DecodeOptions, SlimDirectives } from '@slim-format/core'

export const mainCommand = defineCommand({
  meta: {
    name: 'slim',
    version: '0.1.0',
    description: 'SLIM — Knowledge-Optimized Data Architecture CLI',
  },
  args: {
    input: {
      type: 'positional',
      description: 'Input file path (reads from stdin if omitted)',
      required: false,
    },
    encode: {
      type: 'boolean',
      alias: 'e',
      description: 'Force encode mode (JSON → SLIM)',
    },
    decode: {
      type: 'boolean',
      alias: 'd',
      description: 'Force decode mode (SLIM → JSON)',
    },
    output: {
      type: 'string',
      alias: 'o',
      description: 'Output file path (writes to stdout if omitted)',
    },
    delimiter: {
      type: 'string',
      default: ',',
      description: 'Array delimiter: , (comma), \\t (tab), | (pipe)',
    },
    indent: {
      type: 'string',
      default: '2',
      description: 'Indentation size',
    },
    strict: {
      type: 'boolean',
      default: true,
      description: 'Enable strict mode for decoding',
    },
    keyFolding: {
      type: 'string',
      default: 'off',
      description: 'Key folding mode: off, safe',
    },
    expandPaths: {
      type: 'string',
      default: 'off',
      description: 'Path expansion mode: off, safe',
    },
    stats: {
      type: 'boolean',
      default: false,
      description: 'Show token statistics',
    },
    context: {
      type: 'string',
      description: 'Add @context directive (KEY=VALUE)',
    },
    budget: {
      type: 'string',
      description: 'Set @budget tokens',
    },
  },
  run({ args }) {
    try {
      // Read input
      let inputText: string
      if (args.input && existsSync(args.input)) {
        inputText = readFileSync(args.input, 'utf-8')
      } else if (args.input) {
        consola.error(`File not found: ${args.input}`)
        process.exit(1)
      } else {
        // Read from stdin
        inputText = readFileSync('/dev/stdin', 'utf-8')
      }

      // Detect mode
      const mode = detectMode(inputText, args.encode, args.decode)

      let output: string

      if (mode === 'encode') {
        const data = JSON.parse(inputText)
        const directives: SlimDirectives = {}
        if (args.context) {
          const pairs = args.context.split(',')
          directives.context = {}
          for (const pair of pairs) {
            const [k, v] = pair.split('=')
            if (k && v) directives.context[k.trim()] = v.trim()
          }
        }
        if (args.budget) {
          directives.budget = { tokens: Number(args.budget) }
        }

        const options: EncodeOptions = {
          indent: Number(args.indent),
          delimiter: parseDelimiter(args.delimiter),
          keyFolding: args.keyFolding as 'off' | 'safe',
          directives: Object.keys(directives).length > 0 ? directives : undefined,
        }

        output = encode(data, options)
      } else {
        const options: DecodeOptions = {
          indent: Number(args.indent),
          strict: args.strict,
          expandPaths: args.expandPaths as 'off' | 'safe',
        }

        const result = decode(inputText, options)
        output = JSON.stringify(result, null, 2)
      }

      // Stats
      if (args.stats) {
        const inputTokens = Math.ceil(inputText.length / 4)
        const outputTokens = Math.ceil(output.length / 4)
        const ratio = ((1 - outputTokens / inputTokens) * 100).toFixed(1)
        consola.info(`Input:  ~${inputTokens} tokens (${inputText.length} chars)`)
        consola.info(`Output: ~${outputTokens} tokens (${output.length} chars)`)
        consola.info(`Ratio:  ${ratio}% ${mode === 'encode' ? 'reduction' : 'expansion'}`)
      }

      // Write output
      if (args.output) {
        writeFileSync(args.output, output + '\n', 'utf-8')
        consola.success(`Written to ${args.output}`)
      } else {
        process.stdout.write(output + '\n')
      }
    } catch (err: unknown) {
      consola.error(err instanceof Error ? err.message : String(err))
      process.exit(1)
    }
  },
})

function detectMode(input: string, forceEncode?: boolean, forceDecode?: boolean): 'encode' | 'decode' {
  if (forceEncode) return 'encode'
  if (forceDecode) return 'decode'

  const trimmed = input.trim()
  // If it starts with { or [ it's JSON → encode to SLIM
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'encode'
  // Otherwise assume SLIM → decode to JSON
  return 'decode'
}

function parseDelimiter(input: string): ',' | '\t' | '|' {
  if (input === '\\t' || input === 'tab') return '\t'
  if (input === '|' || input === 'pipe') return '|'
  return ','
}
