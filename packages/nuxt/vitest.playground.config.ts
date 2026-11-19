import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  test: {
    name: 'sdk-playground-browser',
    environment: 'node',
    include: ['test/playground.browser.e2e.ts'],
    testTimeout: 120_000,
  },
})
