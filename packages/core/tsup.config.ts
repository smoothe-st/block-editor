import { defineConfig, type Options } from 'tsup'

export default defineConfig((options: Options) => ({
  // Single entry point for simplicity
  entry: ['src/index.ts'],

  // Output both ESM and CJS for maximum compatibility
  format: ['esm', 'cjs'],

  // Don't generate declarations with tsup - we'll use tsc
  dts: false,

  // Clean output directory
  clean: !options.watch,

  // Source maps for debugging
  sourcemap: true,

  // Only minify for production builds
  minify: !options.watch,

  // No splitting for simpler output
  splitting: false,

  // Tree-shake unused code
  treeshake: true,

  // Target modern JavaScript
  target: 'es2022',

  // Output directory
  outDir: 'dist',

  // Explicit extensions
  outExtension({ format }) {
    return {
      js: format === 'esm' ? '.mjs' : '.cjs',
    }
  },

  // Don't bundle dependencies (library mode)
  external: [],

  // Output settings
  silent: options.watch ? false : true,
}))
