/**
 * HistoryManager handles undo/redo functionality
 * Manages transaction history with time-based grouping
 */

import type { Transaction } from '../types/index.js'
import { generateId } from '../utils/id.js'

/**
 * Configuration for history management
 */
export interface HistoryConfig {
  /** Maximum number of history entries */
  readonly maxSize?: number
  /** Time window for grouping transactions (ms) */
  readonly groupingDelay?: number
  /** Whether to collapse adjacent text changes */
  readonly collapseAdjacentTextChanges?: boolean
}

/**
 * History entry with metadata
 */
interface HistoryEntry {
  readonly transaction: Transaction
  readonly timestamp: number
  readonly groupId?: string
}

/**
 * Statistics about history state
 */
export interface HistoryStats {
  readonly undoStackSize: number
  readonly redoStackSize: number
  readonly totalOperations: number
}

/**
 * HistoryManager provides undo/redo functionality
 *
 * @example
 * ```typescript
 * const history = new HistoryManager({ maxSize: 100 })
 *
 * // Add transaction to history
 * history.push(transaction)
 *
 * // Undo
 * if (history.canUndo()) {
 *   const transaction = history.undo()
 *   // Apply inverted transaction
 * }
 *
 * // Redo
 * if (history.canRedo()) {
 *   const transaction = history.redo()
 *   // Reapply transaction
 * }
 * ```
 *
 * @public
 */
export class HistoryManager {
  private undoStack: HistoryEntry[]
  private redoStack: HistoryEntry[]
  private config: Required<HistoryConfig>
  private lastGroupTime: number = 0
  private currentGroupId: string | null = null

  constructor(config: HistoryConfig = {}) {
    this.undoStack = []
    this.redoStack = []
    this.config = {
      maxSize: config.maxSize ?? 100,
      groupingDelay: config.groupingDelay ?? 500,
      collapseAdjacentTextChanges: config.collapseAdjacentTextChanges ?? true,
    }
  }

  /**
   * Add a transaction to the undo stack
   *
   * @param transaction - Transaction to add
   */
  public push(transaction: Transaction): void {
    const now = Date.now()
    const entry: HistoryEntry = {
      transaction,
      timestamp: now,
    }

    // Determine if this should be grouped with previous transaction
    if (this.shouldGroup(transaction, now)) {
      const groupId = this.currentGroupId ?? generateId()
      this.currentGroupId = groupId
      this.undoStack.push({ ...entry, groupId })
    } else {
      this.currentGroupId = null
      this.undoStack.push(entry)
    }

    // Clear redo stack when new action is performed
    this.redoStack = []

    // Limit history size
    if (this.undoStack.length > this.config.maxSize) {
      this.undoStack.shift()
    }

    this.lastGroupTime = now
  }

  /**
   * Check if undo is available
   *
   * @returns True if there are transactions to undo
   */
  public canUndo(): boolean {
    return this.undoStack.length > 0
  }

  /**
   * Check if redo is available
   *
   * @returns True if there are transactions to redo
   */
  public canRedo(): boolean {
    return this.redoStack.length > 0
  }

  /**
   * Undo the last transaction or group
   * Returns combined transaction if grouped
   *
   * @returns Transaction to execute for undo, or null if nothing to undo
   */
  public undo(): Transaction | null {
    if (!this.canUndo()) {
      return null
    }

    // Get all entries in the same group
    const entries = this.popGroup(this.undoStack)

    // Combine transactions if grouped
    const combinedTransaction = this.combineTransactions(
      entries.map((e) => e.transaction)
    )

    // Move to redo stack
    this.redoStack.push(...entries)

    return combinedTransaction
  }

  /**
   * Redo the last undone transaction or group
   * Returns combined transaction if grouped
   *
   * @returns Transaction to execute for redo, or null if nothing to redo
   */
  public redo(): Transaction | null {
    if (!this.canRedo()) {
      return null
    }

    // Get all entries in the same group
    const entries = this.popGroup(this.redoStack)

    // Combine transactions if grouped
    const combinedTransaction = this.combineTransactions(
      entries.map((e) => e.transaction)
    )

    // Move to undo stack
    this.undoStack.push(...entries)

    return combinedTransaction
  }

  /**
   * Determine if a transaction should be grouped with the previous one
   */
  private shouldGroup(transaction: Transaction, now: number): boolean {
    // Don't group if too much time has passed
    if (now - this.lastGroupTime > this.config.groupingDelay) {
      return false
    }

    // Check if transaction types are groupable
    const isTextChange = transaction.operations.every(
      (op) => op.type === 'update'
    )

    if (!isTextChange) {
      return false
    }

    // Check if previous transaction was also a text change
    const lastEntry = this.undoStack[this.undoStack.length - 1]
    if (!lastEntry) {
      return false
    }

    const lastIsTextChange = lastEntry.transaction.operations.every(
      (op) => op.type === 'update'
    )

    return this.config.collapseAdjacentTextChanges && lastIsTextChange
  }

  /**
   * Pop a group of entries from a stack
   * If the last entry has a groupId, pops all entries with the same groupId
   */
  private popGroup(stack: HistoryEntry[]): HistoryEntry[] {
    const entries: HistoryEntry[] = []
    const lastEntry = stack.pop()

    if (!lastEntry) {
      return entries
    }

    entries.push(lastEntry)

    // If entry has a group ID, get all entries with same group ID
    if (lastEntry.groupId) {
      while (stack.length > 0) {
        const next = stack[stack.length - 1]
        if (next && next.groupId === lastEntry.groupId) {
          entries.push(stack.pop()!)
        } else {
          break
        }
      }
    }

    return entries.reverse()
  }

  /**
   * Combine multiple transactions into one
   */
  private combineTransactions(transactions: readonly Transaction[]): Transaction {
    if (transactions.length === 1) {
      return transactions[0]!
    }

    const base = {
      id: generateId(),
      operations: transactions.flatMap((t) => [...t.operations]),
      timestamp: Date.now(),
    }

    // Check if any transaction has meta
    const hasMeta = transactions.some((t) => t.meta !== undefined)

    if (hasMeta) {
      return {
        ...base,
        meta: {
          combined: true,
          sourceTransactions: transactions.map((t) => t.id),
        },
      }
    }

    return base
  }

  /**
   * Clear all history
   */
  public clear(): void {
    this.undoStack = []
    this.redoStack = []
    this.currentGroupId = null
    this.lastGroupTime = 0
  }

  /**
   * Get statistics about history state
   *
   * @returns History statistics
   */
  public getStats(): HistoryStats {
    return {
      undoStackSize: this.undoStack.length,
      redoStackSize: this.redoStack.length,
      totalOperations: this.undoStack.reduce(
        (sum, entry) => sum + entry.transaction.operations.length,
        0
      ),
    }
  }

  /**
   * Get the undo stack (for debugging)
   * Returns a readonly copy
   */
  public getUndoStack(): readonly HistoryEntry[] {
    return [...this.undoStack]
  }

  /**
   * Get the redo stack (for debugging)
   * Returns a readonly copy
   */
  public getRedoStack(): readonly HistoryEntry[] {
    return [...this.redoStack]
  }
}
