import { defineProject, mergeConfig } from 'vitest/config'
import { sharedTestConfig } from '../../vitest.shared.js'

export default mergeConfig(
  sharedTestConfig,
  defineProject({
    test: {
      name: '@editor/react',
      root: './',
      environment: 'jsdom', // DOM environment for React

      globals: true,
      setupFiles: ['./test-setup.ts'],
    },
  })
)
