import type {
  Transaction,
  Operation,
} from '../types/index.js'
import { generateId } from '../utils/id.js'

/**
 * Create a new transaction with operations
 */
export function createTransaction(
  operations: readonly Operation[],
  meta?: Record<string, unknown>
): Transaction {
  const transaction: Transaction = {
    id: generateId(),
    operations,
    timestamp: Date.now(),
  }

  if (meta !== undefined) {
    return { ...transaction, meta }
  }

  return transaction
}

/**
 * Apply transaction to document
 */
export function applyTransaction(
  document: any,
  transaction: Transaction
): any {
  let result = document

  for (const op of transaction.operations) {
    result = applyOperation(result, op)
  }

  return result
}

function applyOperation(document: any, operation: Operation): any {
  switch (operation.type) {
    case 'insert':
      return insertBlock(document, operation)
    case 'remove':
      return removeBlock(document, operation)
    case 'update':
      return updateBlock(document, operation)
    case 'move':
      return moveBlock(document, operation)
    default:
      return document
  }
}

function insertBlock(doc: any, op: any): any {
  // Implementation
  return doc
}

function removeBlock(doc: any, op: any): any {
  // Implementation
  return doc
}

function updateBlock(doc: any, op: any): any {
  // Implementation
  return doc
}

function moveBlock(doc: any, op: any): any {
  // Implementation
  return doc
}
