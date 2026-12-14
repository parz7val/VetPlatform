import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    alias: { '@': path.resolve(__dirname, './src') },
    environment: 'jsdom',
    include: ['src/**/*.test.tsx'],
    restoreMocks: true,
    unstubEnvs: true,
    isolate: true,
  },
})
