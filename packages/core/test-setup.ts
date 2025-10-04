import { beforeEach, afterEach, vi } from 'vitest'

// Global test setup
beforeEach(() => {
  // Reset mocks before each test
  vi.clearAllMocks()
})

afterEach(() => {
  // Cleanup after each test
  vi.restoreAllMocks()
})

// Export test utilities
export { expect, describe, it, test, beforeEach, afterEach, beforeAll, afterAll, vi } from 'vitest'
