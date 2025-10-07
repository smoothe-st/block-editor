/**
 * Utility functions for working with transactions
 */

import type { Transaction, Operation } from '../types/index.js'
import { generateId } from '../utils/id.js'

/**
 * Create a transaction from a list of operations
 *
 * @param operations - Operations to include
 * @param meta - Optional transaction metadata
 * @returns New transaction
 *
 * @example
 * ```typescript
 * const transaction = createTransaction([
 *   {
 *     type: 'insert',
 *     blockId: 'block-1',
 *     block: { ... },
 *     parentId: null,
 *     index: 0,
 *     timestamp: Date.now()
 *   }
 * ])
 * ```
 *
 * @public
 */
export function createTransaction(
  operations: readonly Operation[],
  meta?: Record<string, unknown>
): Transaction {
  const base = {
    id: generateId(),
    operations,
    timestamp: Date.now(),
  }

  if (meta !== undefined) {
    return { ...base, meta }
  }

  return base
}
