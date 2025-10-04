import { defineProject, mergeConfig } from 'vitest/config'
import { sharedTestConfig } from '../../vitest.shared.js'

export default mergeConfig(
  sharedTestConfig,
  defineProject({
    test: {
      name: '@editor/vue',
      root: './',
      environment: 'jsdom',

      globals: true,
      setupFiles: ['./test-setup.ts'],
    },
  })
)
