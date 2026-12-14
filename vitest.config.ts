import { defineConfig, configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    alias: { '@': path.resolve(__dirname, './src') },
    // Entorno predeterminado 'node' ultrarrápido; archivos con UI usan '// @vitest-environment jsdom'
    environment: 'node',
    exclude: [
      ...configDefaults.exclude,
      'e2e-tests/**',
      'tests/**/*.spec.ts',
      '.agents/**',
      '**/infra.routing.test.ts',
    ],
    restoreMocks: true,
    unstubEnvs: true,
    isolate: true,
  },
})
