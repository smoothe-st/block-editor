import { defineConfig, type Options } from 'tsup'

export default defineConfig((options: Options) => ({
  entry: ['src/index.tsx'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: !options.watch,
  sourcemap: true,
  minify: !options.watch,
  splitting: false, // Simpler for small adapters
  target: 'es2022',
  outDir: 'dist',

  outExtension({ format }) {
    return {
      js: format === 'esm' ? '.mjs' : '.cjs',
    }
  },

  // External dependencies - never bundle peer deps
  external: ['react', 'react-dom', '@editor/core'],

  // JSX configuration
  esbuildOptions(options) {
    options.jsx = 'automatic'
  },
}))
