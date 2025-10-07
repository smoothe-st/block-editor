/**
 * Tests for TransactionProcessor
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { TransactionProcessor } from './TransactionProcessor.js'
import { EventEmitter } from '../events/EventEmitter.js'
import { DocumentModel } from '../document/Document.js'
import { Block } from '../document/Block.js'
import type {
  Transaction,
  EditorState,
  InsertOperation,
  RemoveOperation,
  UpdateOperation,
  MoveOperation,
} from '../types/index.js'

describe('TransactionProcessor', () => {
  let processor: TransactionProcessor
  let eventEmitter: EventEmitter
  let initialState: EditorState

  beforeEach(() => {
    eventEmitter = new EventEmitter()
    processor = new TransactionProcessor(eventEmitter)

    // Create initial document state
    const doc = new DocumentModel('doc-1', [], {}, 0)
    initialState = {
      document: doc,
      selection: null,
      metadata: {
        version: '1.0.0',
        lastModified: Date.now(),
        transactionCount: 0,
      },
    }
  })

  describe('validate', () => {
    it('should validate insert operation successfully', () => {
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

      const result = processor.validate(transaction, initialState)
      expect(result.valid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should fail validation for invalid parent', () => {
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
            parentId: 'nonexistent',
            index: 0,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      const result = processor.validate(transaction, initialState)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Parent block nonexistent not found')
    })

    it('should fail validation for duplicate block ID', () => {
      // First add a block to the state
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

      const transaction: Transaction = {
        operations: [
          {
            type: 'insert',
            blockId: 'block-1',
            block: {
              id: 'block-1',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Duplicate',
            },
            parentId: null,
            index: 1,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      const result = processor.validate(transaction, stateWithBlock)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Block with id block-1 already exists')
    })

    it('should fail validation for removing nonexistent block', () => {
      const transaction: Transaction = {
        operations: [
          {
            type: 'remove',
            blockId: 'nonexistent',
            timestamp: Date.now(),
          } satisfies RemoveOperation,
        ],
        timestamp: Date.now(),
      }

      const result = processor.validate(transaction, initialState)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Block nonexistent not found')
    })

    it('should validate multiple operations in sequence', () => {
      const transaction: Transaction = {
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
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      const result = processor.validate(transaction, initialState)
      expect(result.valid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })
  })

  describe('apply', () => {
    it('should apply insert operation', () => {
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

      const newDoc = processor.apply(transaction, initialState.document)
      expect(newDoc.blocks).toHaveLength(1)
      expect(newDoc.blocks[0]?.id).toBe('block-1')
      expect(newDoc.blocks[0]?.innerHTML).toBe('Hello')
    })

    it('should apply remove operation', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const docWithBlock = new DocumentModel('doc-1', [block], {}, 0)

      const transaction: Transaction = {
        operations: [
          {
            type: 'remove',
            blockId: 'block-1',
            timestamp: Date.now(),
          } satisfies RemoveOperation,
        ],
        timestamp: Date.now(),
      }

      const newDoc = processor.apply(transaction, docWithBlock)
      expect(newDoc.blocks).toHaveLength(0)
    })

    it('should apply update operation', () => {
      const block = new Block(
        'block-1',
        'paragraph',
        { alignment: 'left' },
        [],
        'Hello',
        0,
        null
      )
      const docWithBlock = new DocumentModel('doc-1', [block], {}, 0)

      const transaction: Transaction = {
        operations: [
          {
            type: 'update',
            blockId: 'block-1',
            attributes: { alignment: 'center' },
            timestamp: Date.now(),
          } satisfies UpdateOperation,
        ],
        timestamp: Date.now(),
      }

      const newDoc = processor.apply(transaction, docWithBlock)
      const updatedBlock = newDoc.getBlock('block-1')
      expect(updatedBlock?.attributes.alignment).toBe('center')
    })

    it('should apply move operation', () => {
      const block1 = new Block('block-1', 'paragraph', {}, [], 'First', 0, null)
      const block2 = new Block('block-2', 'paragraph', {}, [], 'Second', 1, null)
      const docWithBlocks = new DocumentModel('doc-1', [block1, block2], {}, 0)

      const transaction: Transaction = {
        operations: [
          {
            type: 'move',
            blockId: 'block-1',
            newParentId: null,
            newIndex: 1,
            timestamp: Date.now(),
          } satisfies MoveOperation,
        ],
        timestamp: Date.now(),
      }

      const newDoc = processor.apply(transaction, docWithBlocks)
      expect(newDoc.blocks[0]?.id).toBe('block-2')
      expect(newDoc.blocks[1]?.id).toBe('block-1')
    })

    it('should apply multiple operations in sequence', () => {
      const transaction: Transaction = {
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
            timestamp: Date.now(),
          } satisfies InsertOperation,
          {
            type: 'update',
            blockId: 'block-1',
            attributes: { alignment: 'center' },
            timestamp: Date.now(),
          } satisfies UpdateOperation,
        ],
        timestamp: Date.now(),
      }

      const newDoc = processor.apply(transaction, initialState.document)
      expect(newDoc.blocks).toHaveLength(2)
      expect(newDoc.blocks[0]?.id).toBe('block-1')
      expect(newDoc.blocks[0]?.attributes.alignment).toBe('center')
      expect(newDoc.blocks[1]?.id).toBe('block-2')
    })

    it('should return unchanged document for empty transaction', () => {
      const transaction: Transaction = {
        operations: [],
        timestamp: Date.now(),
      }

      const newDoc = processor.apply(transaction, initialState.document)
      expect(newDoc).toBe(initialState.document)
    })
  })

  describe('invert', () => {
    it('should invert insert operation to remove', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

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

      const inverted = processor.invert(transaction, stateWithBlock)
      expect(inverted.operations).toHaveLength(1)
      expect(inverted.operations[0]?.type).toBe('remove')
      expect((inverted.operations[0] as RemoveOperation).blockId).toBe('block-1')
    })

    it('should invert remove operation to insert', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

      const transaction: Transaction = {
        operations: [
          {
            type: 'remove',
            blockId: 'block-1',
            timestamp: Date.now(),
          } satisfies RemoveOperation,
        ],
        timestamp: Date.now(),
      }

      const inverted = processor.invert(transaction, stateWithBlock)
      expect(inverted.operations).toHaveLength(1)
      expect(inverted.operations[0]?.type).toBe('insert')
      const insertOp = inverted.operations[0] as InsertOperation
      expect(insertOp.blockId).toBe('block-1')
      expect(insertOp.block.innerHTML).toBe('Hello')
    })

    it('should invert update operation with previous attributes', () => {
      const block = new Block(
        'block-1',
        'paragraph',
        { alignment: 'left', color: 'black' },
        [],
        'Hello',
        0,
        null
      )
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

      const transaction: Transaction = {
        operations: [
          {
            type: 'update',
            blockId: 'block-1',
            attributes: { alignment: 'center' },
            timestamp: Date.now(),
          } satisfies UpdateOperation,
        ],
        timestamp: Date.now(),
      }

      const inverted = processor.invert(transaction, stateWithBlock)
      expect(inverted.operations).toHaveLength(1)
      expect(inverted.operations[0]?.type).toBe('update')
      const updateOp = inverted.operations[0] as UpdateOperation
      expect(updateOp.attributes.alignment).toBe('left')
      expect(updateOp.attributes.color).toBeUndefined() // Only changed attributes
    })

    it('should invert move operation with original position', () => {
      const block1 = new Block('block-1', 'paragraph', {}, [], 'First', 0, null)
      const block2 = new Block('block-2', 'paragraph', {}, [], 'Second', 1, null)
      const stateWithBlocks: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block1, block2], {}, 0),
      }

      const transaction: Transaction = {
        operations: [
          {
            type: 'move',
            blockId: 'block-1',
            newParentId: null,
            newIndex: 1,
            timestamp: Date.now(),
          } satisfies MoveOperation,
        ],
        timestamp: Date.now(),
      }

      const inverted = processor.invert(transaction, stateWithBlocks)
      expect(inverted.operations).toHaveLength(1)
      expect(inverted.operations[0]?.type).toBe('move')
      const moveOp = inverted.operations[0] as MoveOperation
      expect(moveOp.blockId).toBe('block-1')
      expect(moveOp.newIndex).toBe(0) // Original index
    })

    it('should invert multiple operations in reverse order', () => {
      const transaction: Transaction = {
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
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      }

      // Apply to create blocks
      const docAfter = processor.apply(transaction, initialState.document)
      const stateAfter: EditorState = {
        ...initialState,
        document: docAfter,
      }

      const inverted = processor.invert(transaction, stateAfter)
      expect(inverted.operations).toHaveLength(2)
      // Operations should be in reverse order
      expect(inverted.operations[0]?.type).toBe('remove')
      expect((inverted.operations[0] as RemoveOperation).blockId).toBe('block-2')
      expect(inverted.operations[1]?.type).toBe('remove')
      expect((inverted.operations[1] as RemoveOperation).blockId).toBe('block-1')
    })
  })
})
