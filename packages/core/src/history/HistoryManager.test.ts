/**
 * Tests for HistoryManager
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { HistoryManager } from './HistoryManager.js'
import type { Transaction, InsertOperation, UpdateOperation } from '../types/index.js'

describe('HistoryManager', () => {
  let historyManager: HistoryManager

  beforeEach(() => {
    historyManager = new HistoryManager()
  })

  describe('push', () => {
    it('should add transaction to undo stack', () => {
      const transaction: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-1',
            block: {
              id: 'block-1',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Hello',
            },
            parentId: null,
            index: 0,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      historyManager.push(transaction)
      expect(historyManager.canUndo()).toBe(true)
    })

    it('should clear redo stack when new transaction is added', () => {
      const transaction1: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-1',
            block: {
              id: 'block-1',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Hello',
            },
            parentId: null,
            index: 0,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      const transaction2: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-2',
            block: {
              id: 'block-2',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'World',
            },
            parentId: null,
            index: 1,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      historyManager.push(transaction1)
      historyManager.undo()
      expect(historyManager.canRedo()).toBe(true)

      historyManager.push(transaction2)
      expect(historyManager.canRedo()).toBe(false)
    })

    it('should not add transaction with addToHistory: false', () => {
      const transaction: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-1',
            block: {
              id: 'block-1',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Hello',
            },
            parentId: null,
            index: 0,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
        meta: {
          addToHistory: false,
        },
      }

      historyManager.push(transaction)
      expect(historyManager.canUndo()).toBe(false)
    })

    it('should group transactions within time window', async () => {
      const transaction1: Transaction = {
        operations: [
          {
            type: 'update',
            blockId: 'block-1',
            attributes: { text: 'H' },
            timestamp: Date.now(),
          } satisfies UpdateOperation,
        ],
        timestamp: Date.now(),
      }

      const transaction2: Transaction = {
        operations: [
          {
            type: 'update',
            blockId: 'block-1',
            attributes: { text: 'He' },
            timestamp: Date.now(),
          } satisfies UpdateOperation,
        ],
        timestamp: Date.now(),
      }

      historyManager.push(transaction1)
      // Push within grouping window (default 500ms)
      historyManager.push(transaction2)

      // Should have only one undo group
      const undoTx = historyManager.undo()
      expect(undoTx).not.toBeNull()
      expect(undoTx?.operations).toHaveLength(2)
      expect(historyManager.canUndo()).toBe(false)
    })

    it('should not group transactions outside time window', async () => {
      vi.useFakeTimers()
      const baseTime = Date.now()

      const transaction1: Transaction = {
        operations: [
          {
            type: 'update',
            blockId: 'block-1',
            attributes: { text: 'H' },
            timestamp: baseTime,
          } satisfies UpdateOperation,
        ],
        timestamp: baseTime,
      }

      historyManager.push(transaction1)

      // Advance time beyond grouping window (500ms)
      vi.advanceTimersByTime(600)

      const transaction2: Transaction = {
        operations: [
          {
            type: 'update',
            blockId: 'block-1',
            attributes: { text: 'He' },
            timestamp: baseTime + 600,
          } satisfies UpdateOperation,
        ],
        timestamp: baseTime + 600,
      }

      historyManager.push(transaction2)

      // Should have two separate undo groups
      const undoTx1 = historyManager.undo()
      expect(undoTx1?.operations).toHaveLength(1)
      expect(historyManager.canUndo()).toBe(true)

      const undoTx2 = historyManager.undo()
      expect(undoTx2?.operations).toHaveLength(1)
      expect(historyManager.canUndo()).toBe(false)

      vi.useRealTimers()
    })

    it('should respect max history size', () => {
      const smallHistory = new HistoryManager({ maxHistorySize: 2 })

      const transaction1: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-1',
            block: {
              id: 'block-1',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'First',
            },
            parentId: null,
            index: 0,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      const transaction2: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-2',
            block: {
              id: 'block-2',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Second',
            },
            parentId: null,
            index: 1,
            timestamp: Date.now() + 1000,
          } satisfies InsertOperation,
        ],
        timestamp: Date.now() + 1000,
      }

      const transaction3: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-3',
            block: {
              id: 'block-3',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Third',
            },
            parentId: null,
            index: 2,
            timestamp: Date.now() + 2000,
          } satisfies InsertOperation,
        ],
        timestamp: Date.now() + 2000,
      }

      smallHistory.push(transaction1)
      smallHistory.push(transaction2)
      smallHistory.push(transaction3)

      // Should only have 2 transactions
      smallHistory.undo()
      smallHistory.undo()
      expect(smallHistory.canUndo()).toBe(false)
    })
  })

  describe('undo', () => {
    it('should return null when nothing to undo', () => {
      expect(historyManager.undo()).toBeNull()
    })

    it('should return inverted transaction', () => {
      const transaction: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-1',
            block: {
              id: 'block-1',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Hello',
            },
            parentId: null,
            index: 0,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      historyManager.push(transaction)
      const undoTx = historyManager.undo()

      expect(undoTx).not.toBeNull()
      expect(undoTx?.operations).toHaveLength(1)
      expect(undoTx?.operations[0]?.type).toBe('remove')
    })

    it('should move transaction to redo stack', () => {
      const transaction: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-1',
            block: {
              id: 'block-1',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Hello',
            },
            parentId: null,
            index: 0,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      historyManager.push(transaction)
      historyManager.undo()

      expect(historyManager.canUndo()).toBe(false)
      expect(historyManager.canRedo()).toBe(true)
    })

    it('should combine grouped transactions', () => {
      const transaction1: Transaction = {
        operations: [
          {
            type: 'update',
            blockId: 'block-1',
            attributes: { text: 'H' },
            timestamp: Date.now(),
          } satisfies UpdateOperation,
        ],
        timestamp: Date.now(),
      }

      const transaction2: Transaction = {
        operations: [
          {
            type: 'update',
            blockId: 'block-1',
            attributes: { text: 'He' },
            timestamp: Date.now(),
          } satisfies UpdateOperation,
        ],
        timestamp: Date.now(),
      }

      historyManager.push(transaction1)
      historyManager.push(transaction2)

      const undoTx = historyManager.undo()
      expect(undoTx?.operations).toHaveLength(2)
    })
  })

  describe('redo', () => {
    it('should return null when nothing to redo', () => {
      expect(historyManager.redo()).toBeNull()
    })

    it('should return original transaction', () => {
      const transaction: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-1',
            block: {
              id: 'block-1',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Hello',
            },
            parentId: null,
            index: 0,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      historyManager.push(transaction)
      historyManager.undo()
      const redoTx = historyManager.redo()

      expect(redoTx).not.toBeNull()
      expect(redoTx?.operations).toHaveLength(1)
      expect(redoTx?.operations[0]?.type).toBe('insert')
    })

    it('should move transaction back to undo stack', () => {
      const transaction: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-1',
            block: {
              id: 'block-1',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Hello',
            },
            parentId: null,
            index: 0,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      historyManager.push(transaction)
      historyManager.undo()
      historyManager.redo()

      expect(historyManager.canUndo()).toBe(true)
      expect(historyManager.canRedo()).toBe(false)
    })

    it('should combine grouped transactions', () => {
      const transaction1: Transaction = {
        operations: [
          {
            type: 'update',
            blockId: 'block-1',
            attributes: { text: 'H' },
            timestamp: Date.now(),
          } satisfies UpdateOperation,
        ],
        timestamp: Date.now(),
      }

      const transaction2: Transaction = {
        operations: [
          {
            type: 'update',
            blockId: 'block-1',
            attributes: { text: 'He' },
            timestamp: Date.now(),
          } satisfies UpdateOperation,
        ],
        timestamp: Date.now(),
      }

      historyManager.push(transaction1)
      historyManager.push(transaction2)
      historyManager.undo()

      const redoTx = historyManager.redo()
      expect(redoTx?.operations).toHaveLength(2)
    })
  })

  describe('canUndo', () => {
    it('should return false when undo stack is empty', () => {
      expect(historyManager.canUndo()).toBe(false)
    })

    it('should return true when transactions exist', () => {
      const transaction: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-1',
            block: {
              id: 'block-1',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Hello',
            },
            parentId: null,
            index: 0,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      historyManager.push(transaction)
      expect(historyManager.canUndo()).toBe(true)
    })
  })

  describe('canRedo', () => {
    it('should return false when redo stack is empty', () => {
      expect(historyManager.canRedo()).toBe(false)
    })

    it('should return true after undo', () => {
      const transaction: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-1',
            block: {
              id: 'block-1',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Hello',
            },
            parentId: null,
            index: 0,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      historyManager.push(transaction)
      historyManager.undo()
      expect(historyManager.canRedo()).toBe(true)
    })
  })

  describe('clear', () => {
    it('should clear both undo and redo stacks', () => {
      const transaction: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-1',
            block: {
              id: 'block-1',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Hello',
            },
            parentId: null,
            index: 0,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      historyManager.push(transaction)
      historyManager.undo()
      expect(historyManager.canUndo()).toBe(false)
      expect(historyManager.canRedo()).toBe(true)

      historyManager.clear()
      expect(historyManager.canUndo()).toBe(false)
      expect(historyManager.canRedo()).toBe(false)
    })
  })

  describe('multiple undo/redo operations', () => {
    it('should handle multiple undo and redo operations correctly', () => {
      const transaction1: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-1',
            block: {
              id: 'block-1',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'First',
            },
            parentId: null,
            index: 0,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      const transaction2: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-2',
            block: {
              id: 'block-2',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Second',
            },
            parentId: null,
            index: 1,
            timestamp: Date.now() + 1000,
          } satisfies InsertOperation,
        ],
        timestamp: Date.now() + 1000,
      }

      historyManager.push(transaction1)
      historyManager.push(transaction2)

      // Undo both
      historyManager.undo()
      historyManager.undo()
      expect(historyManager.canUndo()).toBe(false)
      expect(historyManager.canRedo()).toBe(true)

      // Redo both
      historyManager.redo()
      historyManager.redo()
      expect(historyManager.canUndo()).toBe(true)
      expect(historyManager.canRedo()).toBe(false)

      // Undo one
      historyManager.undo()
      expect(historyManager.canUndo()).toBe(true)
      expect(historyManager.canRedo()).toBe(true)
    })
  })
})
