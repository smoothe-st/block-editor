/**
 * TransactionProcessor coordinates operation handlers
 * Validates and applies transactions to documents
 */

import type {
  Transaction,
  Operation,
  EditorState,
  ValidationResult,
  ValidationError,
  OperationType,
} from '../types/index.js'
import type { EventEmitter } from '../events/EventEmitter.js'
import type { OperationHandler } from './operations/OperationHandler.js'
import {
  InsertOperationHandler,
  RemoveOperationHandler,
  UpdateOperationHandler,
  MoveOperationHandler,
} from './operations/index.js'

/**
 * TransactionProcessor validates and applies transactions
 *
 * @example
 * ```typescript
 * const processor = new TransactionProcessor(emitter)
 *
 * // Validate transaction
 * const result = processor.validate(transaction, state)
 * if (!result.valid) {
 *   console.error('Invalid transaction:', result.errors)
 * }
 *
 * // Apply transaction
 * const newState = processor.apply(transaction, state)
 * ```
 *
 * @public
 */
export class TransactionProcessor {
  private operationHandlers: Map<OperationType, OperationHandler>

  constructor(private eventEmitter: EventEmitter) {
    this.operationHandlers = new Map()
    this.operationHandlers.set('insert', new InsertOperationHandler())
    this.operationHandlers.set('remove', new RemoveOperationHandler())
    this.operationHandlers.set('update', new UpdateOperationHandler())
    this.operationHandlers.set('move', new MoveOperationHandler())
  }

  /**
   * Validate a transaction against current state
   *
   * @param transaction - Transaction to validate
   * @param state - Current editor state
   * @returns Validation result with errors if invalid
   */
  public validate(
    transaction: Transaction,
    state: EditorState
  ): ValidationResult {
    const errors: ValidationError[] = []

    if (!transaction.operations || transaction.operations.length === 0) {
      errors.push({
        code: 'empty_transaction',
        message: 'Transaction must have at least one operation',
        severity: 'error',
      })
    }

    for (const operation of transaction.operations) {
      const handler = this.operationHandlers.get(operation.type)
      if (!handler) {
        errors.push({
          code: 'unknown_operation',
          message: `Unknown operation type: ${operation.type}`,
          severity: 'error',
        })
        continue
      }

      const validation = handler.validate(operation, state)
      if (!validation.valid && validation.errors) {
        errors.push(...validation.errors)
      }
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
    }
  }

  /**
   * Apply a transaction to current state
   * Creates a new state with the transaction applied
   *
   * @param transaction - Transaction to apply
   * @param state - Current editor state
   * @returns New editor state
   */
  public apply(transaction: Transaction, state: EditorState): EditorState {
    let newDocument = state.document

    // Apply each operation in sequence
    for (const operation of transaction.operations) {
      const handler = this.operationHandlers.get(operation.type)
      if (!handler) {
        throw new Error(`No handler for operation type: ${operation.type}`)
      }

      newDocument = handler.apply(operation, newDocument)
    }

    return {
      ...state,
      document: newDocument,
      metadata: {
        ...state.metadata,
        lastModified: Date.now(),
        transactionCount: state.metadata.transactionCount + 1,
      },
    }
  }

  /**
   * Invert a transaction for undo
   * Creates a transaction that reverses the effects
   *
   * @param transaction - Transaction to invert
   * @param state - State before transaction was applied
   * @returns Inverted transaction
   */
  public invert(transaction: Transaction, state: EditorState): Transaction {
    const invertedOperations: Operation[] = []

    // Process operations in reverse order
    for (let i = transaction.operations.length - 1; i >= 0; i--) {
      const operation = transaction.operations[i]!
      const handler = this.operationHandlers.get(operation.type)

      if (!handler) {
        throw new Error(`No handler for operation type: ${operation.type}`)
      }

      const inverted = handler.invert(operation, state)
      invertedOperations.push(inverted)
    }

    const base = {
      id: `inverted-${transaction.id}`,
      operations: invertedOperations,
      timestamp: Date.now(),
    }

    if (transaction.meta !== undefined) {
      return {
        ...base,
        meta: {
          ...transaction.meta,
          invertedFrom: transaction.id,
        },
      }
    }

    return base
  }

  /**
   * Register a custom operation handler
   *
   * @param type - Operation type
   * @param handler - Operation handler
   */
  public registerOperationHandler(
    type: OperationType,
    handler: OperationHandler
  ): void {
    this.operationHandlers.set(type, handler)
  }

  /**
   * Get an operation handler by type
   *
   * @param type - Operation type
   * @returns Operation handler or undefined
   */
  public getOperationHandler(
    type: OperationType
  ): OperationHandler | undefined {
    return this.operationHandlers.get(type)
  }
}
