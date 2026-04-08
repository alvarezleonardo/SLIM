import { describe, expect, it } from 'vitest'
import { execSync } from 'node:child_process'
import { writeFileSync, readFileSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const CLI_PATH = join(__dirname, '..', '..', 'bin', 'slim.mjs')
const TMP = tmpdir()

function run(args: string, stdin?: string): string {
  const input = stdin ? `echo '${stdin}' | ` : ''
  // Use ts-node or direct node for testing
  return execSync(`${input}node --import tsx ${CLI_PATH} ${args}`, {
    encoding: 'utf-8',
    cwd: join(__dirname, '..', '..'),
    env: { ...process.env, NODE_NO_WARNINGS: '1' },
  }).trim()
}

describe('CLI (unit)', () => {
  // Note: Full CLI integration tests require built dist/
  // These are simpler unit-style tests of the logic

  it('exports mainCommand', async () => {
    const mod = await import('../index.ts')
    expect(mod.mainCommand).toBeDefined()
    expect(mod.mainCommand.meta?.name).toBe('slim')
  })
})
