import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Projects configuration for monorepo
    projects: [
      'packages/core',
      'packages/react',
      'packages/vue',
      'packages/angular',
    ],

    // Global coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json', 'lcov'],
      reportsDirectory: './coverage',
      exclude: [
        '**/node_modules/**',
        '**/dist/**',
        '**/*.config.*',
        '**/test/**',
        '**/*.test.*',
        '**/*.spec.*',
      ],
      include: [
        'packages/*/src/**/*.ts',
        'packages/*/src/**/*.tsx',
      ],
    },

    // Reporter configuration
    reporters: ['default', 'html'],
  },
})
