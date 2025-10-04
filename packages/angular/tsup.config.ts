import { defineConfig, type Options } from 'tsup'

export default defineConfig((options: Options) => ({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: !options.watch,
  sourcemap: true,
  minify: !options.watch,
  splitting: false,
  target: 'es2022',
  outDir: 'dist',

  outExtension({ format }) {
    return {
      js: format === 'esm' ? '.mjs' : '.cjs',
    }
  },

  external: ['@angular/core', '@editor/core'],

  // Support Angular decorators
  esbuildOptions(options) {
    options.tsconfigRaw = {
      compilerOptions: {
        experimentalDecorators: true,
        emitDecoratorMetadata: true,
      },
    }
  },
}))
