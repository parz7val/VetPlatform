import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    // `dist/` contiene los mismos tests ya compilados a .js. Sin esta
    // exclusión vitest los ejecuta por duplicado después de cada build, lo que
    // infla el recuento y hace que un test borrado siga "pasando" desde la
    // copia compilada.
    exclude: ['**/node_modules/**', '**/dist/**'],
  },
});
