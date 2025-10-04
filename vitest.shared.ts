import { defineConfig } from 'vitest/config'

export const sharedTestConfig = defineConfig({
  test: {
    globals: true,
    environment: 'node',

    // Test file patterns
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/dist/**'],

    // Coverage configuration
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.{test,spec}.{ts,tsx}',
        'src/**/*.d.ts',
        'src/**/index.ts', // Often just re-exports
      ],
    },

    // Test isolation
    isolate: true,

    // Timeouts
    testTimeout: 5000,
    hookTimeout: 10000,
  },
})
