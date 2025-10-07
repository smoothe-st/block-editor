/**
 * TransactionQueue manages sequential processing of transactions
 * Solves re-entrancy issues by queuing transactions and processing them one at a time
 */

import type { Transaction } from '../types/index.js'

/**
 * Queued transaction with promise resolution handlers
 */
export interface QueuedTransaction {
  readonly transaction: Transaction
  readonly resolve: (result: boolean) => void
  readonly reject: (error: Error) => void
  readonly timestamp: number
  readonly source?: 'user' | 'history' | 'collaboration' | 'api' | undefined
}

/**
 * Transaction processor function type
 */
export type TransactionProcessorFn = (
  transaction: Transaction
) => Promise<boolean>

/**
 * TransactionQueue processes transactions sequentially
 * Prevents re-entrancy issues while allowing nested transaction dispatches
 *
 * @example
 * ```typescript
 * const queue = new TransactionQueue(async (tx) => {
 *   // Process transaction
 *   return true
 * })
 *
 * // Enqueue transaction
 * const success = await queue.enqueue(transaction)
 * ```
 *
 * @public
 */
export class TransactionQueue {
  private queue: QueuedTransaction[] = []
  private processing: boolean = false
  private processor: TransactionProcessorFn

  constructor(processor: TransactionProcessorFn) {
    this.processor = processor
  }

  /**
   * Enqueue a transaction for processing
   *
   * @param transaction - Transaction to enqueue
   * @param source - Source of transaction (user, history, etc.)
   * @returns Promise that resolves when transaction is processed
   */
  public async enqueue(
    transaction: Transaction,
    source?: 'user' | 'history' | 'collaboration' | 'api'
  ): Promise<boolean> {
    return new Promise((resolve, reject) => {
      this.queue.push({
        transaction,
        resolve,
        reject,
        timestamp: Date.now(),
        source,
      })

      // Start processing if not already processing
      if (!this.processing) {
        this.processQueue().catch((error: Error) => {
          console.error('Error processing transaction queue:', error)
        })
      }
    })
  }

  /**
   * Process queued transactions sequentially
   */
  private async processQueue(): Promise<void> {
    if (this.processing || this.queue.length === 0) {
      return
    }

    this.processing = true

    while (this.queue.length > 0) {
      const item = this.queue.shift()!

      try {
        const result = await this.processor(item.transaction)
        item.resolve(result)
      } catch (error) {
        item.reject(error as Error)
      }
    }

    this.processing = false
  }

  /**
   * Clear all queued transactions
   * Rejects all pending promises
   */
  public clear(): void {
    this.queue.forEach((item) => {
      item.reject(new Error('Queue cleared'))
    })
    this.queue = []
  }

  /**
   * Get current queue size
   *
   * @returns Number of queued transactions
   */
  public get size(): number {
    return this.queue.length
  }

  /**
   * Check if queue is currently processing
   *
   * @returns True if processing
   */
  public get isProcessing(): boolean {
    return this.processing
  }

  /**
   * Get all queued transactions (for debugging)
   *
   * @returns Array of queued transactions
   */
  public getQueue(): readonly QueuedTransaction[] {
    return [...this.queue]
  }
}
