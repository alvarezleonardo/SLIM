import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: {
    index: 'src/cli-entry.ts',
  },
  dts: true,
})
