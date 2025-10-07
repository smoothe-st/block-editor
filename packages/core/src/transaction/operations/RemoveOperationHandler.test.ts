/**
 * Tests for RemoveOperationHandler
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { RemoveOperationHandler } from './RemoveOperationHandler.js'
import { DocumentModel } from '../../document/Document.js'
import { Block } from '../../document/Block.js'
import type { RemoveOperation, EditorState, InsertOperation } from '../../types/index.js'

describe('RemoveOperationHandler', () => {
  let handler: RemoveOperationHandler
  let initialState: EditorState

  beforeEach(() => {
    handler = new RemoveOperationHandler()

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
    it('should validate removal of existing block', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

      const operation: RemoveOperation = {
        type: 'remove',
        blockId: 'block-1',
        timestamp: Date.now(),
      }

      const result = handler.validate(operation, stateWithBlock)
      expect(result.valid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should fail validation when block does not exist', () => {
      const operation: RemoveOperation = {
        type: 'remove',
        blockId: 'nonexistent',
        timestamp: Date.now(),
      }

      const result = handler.validate(operation, initialState)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Block nonexistent not found')
    })
  })

  describe('apply', () => {
    it('should remove block from root level', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const docWithBlock = new DocumentModel('doc-1', [block], {}, 0)

      const operation: RemoveOperation = {
        type: 'remove',
        blockId: 'block-1',
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlock)
      expect(newDoc.blocks).toHaveLength(0)
      expect(newDoc.getBlock('block-1')).toBeNull()
    })

    it('should remove block and update subsequent indices', () => {
      const block1 = new Block('block-1', 'paragraph', {}, [], 'First', 0, null)
      const block2 = new Block('block-2', 'paragraph', {}, [], 'Second', 1, null)
      const block3 = new Block('block-3', 'paragraph', {}, [], 'Third', 2, null)
      const docWithBlocks = new DocumentModel('doc-1', [block1, block2, block3], {}, 0)

      const operation: RemoveOperation = {
        type: 'remove',
        blockId: 'block-2',
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlocks)
      expect(newDoc.blocks).toHaveLength(2)
      expect(newDoc.blocks[0]?.id).toBe('block-1')
      expect(newDoc.blocks[0]?.index).toBe(0)
      expect(newDoc.blocks[1]?.id).toBe('block-3')
      expect(newDoc.blocks[1]?.index).toBe(1) // Index updated
    })

    it('should remove block from parent children', () => {
      const child1 = new Block('child-1', 'paragraph', {}, [], 'First', 0, 'parent')
      const child2 = new Block('child-2', 'paragraph', {}, [], 'Second', 1, 'parent')
      const parent = new Block('parent', 'container', {}, [child1, child2], '', 0, null)
      const docWithParent = new DocumentModel('doc-1', [parent], {}, 0)

      const operation: RemoveOperation = {
        type: 'remove',
        blockId: 'child-1',
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithParent)
      const updatedParent = newDoc.getBlock('parent')
      expect(updatedParent?.children).toHaveLength(1)
      expect(updatedParent?.children[0]?.id).toBe('child-2')
      expect(updatedParent?.children[0]?.index).toBe(0) // Index updated
    })

    it('should remove block with nested children', () => {
      const grandchild = new Block('grandchild', 'paragraph', {}, [], 'Deep', 0, 'child')
      const child = new Block('child', 'container', {}, [grandchild], '', 0, 'parent')
      const parent = new Block('parent', 'container', {}, [child], '', 0, null)
      const docWithNested = new DocumentModel('doc-1', [parent], {}, 0)

      const operation: RemoveOperation = {
        type: 'remove',
        blockId: 'child',
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithNested)
      const updatedParent = newDoc.getBlock('parent')
      expect(updatedParent?.children).toHaveLength(0)
      expect(newDoc.getBlock('child')).toBeNull()
      expect(newDoc.getBlock('grandchild')).toBeNull()
    })

    it('should return unchanged document when block does not exist', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const docWithBlock = new DocumentModel('doc-1', [block], {}, 0)

      const operation: RemoveOperation = {
        type: 'remove',
        blockId: 'nonexistent',
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlock)
      expect(newDoc).toBe(docWithBlock)
    })

    it('should remove first block correctly', () => {
      const block1 = new Block('block-1', 'paragraph', {}, [], 'First', 0, null)
      const block2 = new Block('block-2', 'paragraph', {}, [], 'Second', 1, null)
      const docWithBlocks = new DocumentModel('doc-1', [block1, block2], {}, 0)

      const operation: RemoveOperation = {
        type: 'remove',
        blockId: 'block-1',
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlocks)
      expect(newDoc.blocks).toHaveLength(1)
      expect(newDoc.blocks[0]?.id).toBe('block-2')
      expect(newDoc.blocks[0]?.index).toBe(0)
    })

    it('should remove last block correctly', () => {
      const block1 = new Block('block-1', 'paragraph', {}, [], 'First', 0, null)
      const block2 = new Block('block-2', 'paragraph', {}, [], 'Second', 1, null)
      const docWithBlocks = new DocumentModel('doc-1', [block1, block2], {}, 0)

      const operation: RemoveOperation = {
        type: 'remove',
        blockId: 'block-2',
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlocks)
      expect(newDoc.blocks).toHaveLength(1)
      expect(newDoc.blocks[0]?.id).toBe('block-1')
      expect(newDoc.blocks[0]?.index).toBe(0)
    })
  })

  describe('invert', () => {
    it('should invert to insert operation', () => {
      const block = new Block('block-1', 'paragraph', { color: 'red' }, [], 'Hello', 0, null)
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

      const operation: RemoveOperation = {
        type: 'remove',
        blockId: 'block-1',
        timestamp: Date.now(),
      }

      const invertedOp = handler.invert(operation, stateWithBlock)
      expect(invertedOp.type).toBe('insert')
      const insertOp = invertedOp as InsertOperation
      expect(insertOp.blockId).toBe('block-1')
      expect(insertOp.block.id).toBe('block-1')
      expect(insertOp.block.type).toBe('paragraph')
      expect(insertOp.block.innerHTML).toBe('Hello')
      expect(insertOp.block.attributes.color).toBe('red')
      expect(insertOp.parentId).toBe(null)
      expect(insertOp.index).toBe(0)
    })

    it('should invert child block removal to insert with parent', () => {
      const child = new Block('child-1', 'paragraph', {}, [], 'Child', 0, 'parent')
      const parent = new Block('parent', 'container', {}, [child], '', 0, null)
      const stateWithParent: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [parent], {}, 0),
      }

      const operation: RemoveOperation = {
        type: 'remove',
        blockId: 'child-1',
        timestamp: Date.now(),
      }

      const invertedOp = handler.invert(operation, stateWithParent)
      const insertOp = invertedOp as InsertOperation
      expect(insertOp.parentId).toBe('parent')
      expect(insertOp.index).toBe(0)
    })

    it('should invert removal of block with children', () => {
      const grandchild = new Block('grandchild', 'paragraph', {}, [], 'Deep', 0, 'child')
      const child = new Block('child', 'container', {}, [grandchild], '', 0, 'parent')
      const parent = new Block('parent', 'container', {}, [child], '', 0, null)
      const stateWithNested: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [parent], {}, 0),
      }

      const operation: RemoveOperation = {
        type: 'remove',
        blockId: 'child',
        timestamp: Date.now(),
      }

      const invertedOp = handler.invert(operation, stateWithNested)
      const insertOp = invertedOp as InsertOperation
      expect(insertOp.block.children).toHaveLength(1)
      expect(insertOp.block.children?.[0]?.id).toBe('grandchild')
      expect(insertOp.block.children?.[0]?.innerHTML).toBe('Deep')
    })

    it('should throw error when block not found', () => {
      const operation: RemoveOperation = {
        type: 'remove',
        blockId: 'nonexistent',
        timestamp: Date.now(),
      }

      expect(() => handler.invert(operation, initialState)).toThrow(
        'Cannot invert remove: block nonexistent not found'
      )
    })
  })
})
