import { defineProject, mergeConfig } from 'vitest/config'
import { sharedTestConfig } from '../../vitest.shared.js'

export default mergeConfig(
  sharedTestConfig,
  defineProject({
    test: {
      name: '@editor/core',
      root: './',
      environment: 'node',

      // Core-specific configuration
      setupFiles: ['./test-setup.ts'],
    },
  })
)
