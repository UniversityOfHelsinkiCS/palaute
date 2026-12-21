import path from 'path'
import { defineConfig } from 'vitest/config'

// Unit tests. Separate from vite.config.ts, which builds the client and injects node-config into it.
// End-to-end tests are Playwright specs in e2e/.
export default defineConfig({
  resolve: { alias: { '@common': path.resolve(__dirname, 'src/common') } },
  test: {
    include: ['src/server/**/*.test.ts', 'src/client/**/*.test.ts', 'src/common/**/*.test.ts'],
    environment: 'node',
  },
})
