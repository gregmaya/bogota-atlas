import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Names each build, so a tab left open notices when the site is replaced (src/state/freshness.ts).
const build = new Date().toISOString()
const buildFile: Plugin = {
  name: 'build-file',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'build.json', source: JSON.stringify({ build }) })
  },
}

// Served from https://gregmaya.github.io/bogota-atlas/ (ADR-0005).
export default defineConfig({
  base: '/bogota-atlas/',
  plugins: [react(), buildFile],
  define: { __BUILD__: JSON.stringify(build) },
  // The preview adds its own data (scripts/make-preview.mjs).
  publicDir: process.env.ATLAS_PREVIEW ? false : 'public',
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
  },
})
