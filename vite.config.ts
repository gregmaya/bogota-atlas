import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Served from https://gregmaya.github.io/bogota-atlas/ (ADR-0005).
export default defineConfig({
  base: '/bogota-atlas/',
  plugins: [react()],
  // The preview adds its own data (scripts/make-preview.mjs).
  publicDir: process.env.ATLAS_PREVIEW ? false : 'public',
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
  },
})
