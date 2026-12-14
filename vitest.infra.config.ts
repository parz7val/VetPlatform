import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    globals: true,
    alias: { '@': path.resolve(__dirname, './src') },
    environment: 'node',
    include: ['src/services/__tests__/infra.routing.test.ts'],
    restoreMocks: true,
    unstubEnvs: true,
  },
})
