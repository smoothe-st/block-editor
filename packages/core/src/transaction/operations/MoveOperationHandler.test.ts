/**
 * Tests for MoveOperationHandler
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { MoveOperationHandler } from './MoveOperationHandler.js'
import { DocumentModel } from '../../document/Document.js'
import { Block } from '../../document/Block.js'
import type { MoveOperation, EditorState } from '../../types/index.js'

describe('MoveOperationHandler', () => {
  let handler: MoveOperationHandler
  let initialState: EditorState

  beforeEach(() => {
    handler = new MoveOperationHandler()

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
    it('should validate move of existing block', () => {
      const block1 = new Block('block-1', 'paragraph', {}, [], 'First', 0, null)
      const block2 = new Block('block-2', 'paragraph', {}, [], 'Second', 1, null)
      const stateWithBlocks: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block1, block2], {}, 0),
      }

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'block-1',
        newParentId: null,
        newIndex: 1,
        timestamp: Date.now(),
      }

      const result = handler.validate(operation, stateWithBlocks)
      expect(result.valid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should fail validation when block does not exist', () => {
      const operation: MoveOperation = {
        type: 'move',
        blockId: 'nonexistent',
        newParentId: null,
        newIndex: 0,
        timestamp: Date.now(),
      }

      const result = handler.validate(operation, initialState)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Block nonexistent not found')
    })

    it('should fail validation when new parent does not exist', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'block-1',
        newParentId: 'nonexistent',
        newIndex: 0,
        timestamp: Date.now(),
      }

      const result = handler.validate(operation, stateWithBlock)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('New parent block nonexistent not found')
    })

    it('should fail validation when moving block into itself', () => {
      const block = new Block('block-1', 'container', {}, [], '', 0, null)
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'block-1',
        newParentId: 'block-1',
        newIndex: 0,
        timestamp: Date.now(),
      }

      const result = handler.validate(operation, stateWithBlock)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Cannot move a block into itself')
    })

    it('should fail validation when moving block into its descendant', () => {
      const grandchild = new Block('grandchild', 'paragraph', {}, [], 'Deep', 0, 'child')
      const child = new Block('child', 'container', {}, [grandchild], '', 0, 'parent')
      const parent = new Block('parent', 'container', {}, [child], '', 0, null)
      const stateWithNested: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [parent], {}, 0),
      }

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'parent',
        newParentId: 'grandchild',
        newIndex: 0,
        timestamp: Date.now(),
      }

      const result = handler.validate(operation, stateWithNested)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Cannot move a block into its own descendants')
    })

    it('should fail validation for negative index', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'block-1',
        newParentId: null,
        newIndex: -1,
        timestamp: Date.now(),
      }

      const result = handler.validate(operation, stateWithBlock)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Invalid index -1, must be >= 0')
    })
  })

  describe('apply', () => {
    it('should move block to new position at root level', () => {
      const block1 = new Block('block-1', 'paragraph', {}, [], 'First', 0, null)
      const block2 = new Block('block-2', 'paragraph', {}, [], 'Second', 1, null)
      const block3 = new Block('block-3', 'paragraph', {}, [], 'Third', 2, null)
      const docWithBlocks = new DocumentModel('doc-1', [block1, block2, block3], {}, 0)

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'block-1',
        newParentId: null,
        newIndex: 2,
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlocks)
      expect(newDoc.blocks[0]?.id).toBe('block-2')
      expect(newDoc.blocks[0]?.index).toBe(0)
      expect(newDoc.blocks[1]?.id).toBe('block-3')
      expect(newDoc.blocks[1]?.index).toBe(1)
      expect(newDoc.blocks[2]?.id).toBe('block-1')
      expect(newDoc.blocks[2]?.index).toBe(2)
    })

    it('should move block from root to parent', () => {
      const block1 = new Block('block-1', 'paragraph', {}, [], 'First', 0, null)
      const parent = new Block('parent', 'container', {}, [], '', 1, null)
      const docWithBlocks = new DocumentModel('doc-1', [block1, parent], {}, 0)

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'block-1',
        newParentId: 'parent',
        newIndex: 0,
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlocks)
      expect(newDoc.blocks).toHaveLength(1)
      expect(newDoc.blocks[0]?.id).toBe('parent')
      const updatedParent = newDoc.getBlock('parent')
      expect(updatedParent?.children).toHaveLength(1)
      expect(updatedParent?.children[0]?.id).toBe('block-1')
      expect(updatedParent?.children[0]?.parentId).toBe('parent')
    })

    it('should move block from parent to root', () => {
      const child = new Block('child-1', 'paragraph', {}, [], 'Child', 0, 'parent')
      const parent = new Block('parent', 'container', {}, [child], '', 0, null)
      const docWithParent = new DocumentModel('doc-1', [parent], {}, 0)

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'child-1',
        newParentId: null,
        newIndex: 0,
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithParent)
      expect(newDoc.blocks).toHaveLength(2)
      expect(newDoc.blocks[0]?.id).toBe('child-1')
      expect(newDoc.blocks[0]?.parentId).toBe(null)
      expect(newDoc.blocks[1]?.id).toBe('parent')
      const updatedParent = newDoc.getBlock('parent')
      expect(updatedParent?.children).toHaveLength(0)
    })

    it('should move block between parents', () => {
      const child = new Block('child-1', 'paragraph', {}, [], 'Child', 0, 'parent1')
      const parent1 = new Block('parent1', 'container', {}, [child], '', 0, null)
      const parent2 = new Block('parent2', 'container', {}, [], '', 1, null)
      const docWithParents = new DocumentModel('doc-1', [parent1, parent2], {}, 0)

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'child-1',
        newParentId: 'parent2',
        newIndex: 0,
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithParents)
      const updatedParent1 = newDoc.getBlock('parent1')
      expect(updatedParent1?.children).toHaveLength(0)
      const updatedParent2 = newDoc.getBlock('parent2')
      expect(updatedParent2?.children).toHaveLength(1)
      expect(updatedParent2?.children[0]?.id).toBe('child-1')
      expect(updatedParent2?.children[0]?.parentId).toBe('parent2')
    })

    it('should move block with children', () => {
      const grandchild = new Block('grandchild', 'paragraph', {}, [], 'Deep', 0, 'child')
      const child = new Block('child', 'container', {}, [grandchild], '', 0, null)
      const other = new Block('other', 'paragraph', {}, [], 'Other', 1, null)
      const docWithBlocks = new DocumentModel('doc-1', [child, other], {}, 0)

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'child',
        newParentId: null,
        newIndex: 1,
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlocks)
      const movedBlock = newDoc.getBlock('child')
      expect(movedBlock?.children).toHaveLength(1)
      expect(movedBlock?.children[0]?.id).toBe('grandchild')
    })

    it('should return unchanged document when block does not exist', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const docWithBlock = new DocumentModel('doc-1', [block], {}, 0)

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'nonexistent',
        newParentId: null,
        newIndex: 0,
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlock)
      expect(newDoc).toBe(docWithBlock)
    })

    it('should update indices correctly when moving forward', () => {
      const block1 = new Block('block-1', 'paragraph', {}, [], 'First', 0, null)
      const block2 = new Block('block-2', 'paragraph', {}, [], 'Second', 1, null)
      const block3 = new Block('block-3', 'paragraph', {}, [], 'Third', 2, null)
      const docWithBlocks = new DocumentModel('doc-1', [block1, block2, block3], {}, 0)

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'block-1',
        newParentId: null,
        newIndex: 2,
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlocks)
      // Check all indices
      for (let i = 0; i < newDoc.blocks.length; i++) {
        expect(newDoc.blocks[i]?.index).toBe(i)
      }
    })

    it('should update indices correctly when moving backward', () => {
      const block1 = new Block('block-1', 'paragraph', {}, [], 'First', 0, null)
      const block2 = new Block('block-2', 'paragraph', {}, [], 'Second', 1, null)
      const block3 = new Block('block-3', 'paragraph', {}, [], 'Third', 2, null)
      const docWithBlocks = new DocumentModel('doc-1', [block1, block2, block3], {}, 0)

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'block-3',
        newParentId: null,
        newIndex: 0,
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlocks)
      // Check all indices
      for (let i = 0; i < newDoc.blocks.length; i++) {
        expect(newDoc.blocks[i]?.index).toBe(i)
      }
    })
  })

  describe('invert', () => {
    it('should invert move with original position', () => {
      const block1 = new Block('block-1', 'paragraph', {}, [], 'First', 0, null)
      const block2 = new Block('block-2', 'paragraph', {}, [], 'Second', 1, null)
      const stateWithBlocks: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block1, block2], {}, 0),
      }

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'block-1',
        newParentId: null,
        newIndex: 1,
        timestamp: Date.now(),
      }

      const invertedOp = handler.invert(operation, stateWithBlocks)
      expect(invertedOp.type).toBe('move')
      const moveOp = invertedOp as MoveOperation
      expect(moveOp.blockId).toBe('block-1')
      expect(moveOp.newParentId).toBe(null)
      expect(moveOp.newIndex).toBe(0) // Original index
    })

    it('should invert move with original parent', () => {
      const child = new Block('child-1', 'paragraph', {}, [], 'Child', 0, 'parent')
      const parent = new Block('parent', 'container', {}, [child], '', 0, null)
      const stateWithParent: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [parent], {}, 0),
      }

      const operation: MoveOperation = {
        type: 'move',
        blockId: 'child-1',
        newParentId: null,
        newIndex: 0,
        timestamp: Date.now(),
      }

      const invertedOp = handler.invert(operation, stateWithParent)
      const moveOp = invertedOp as MoveOperation
      expect(moveOp.newParentId).toBe('parent')
      expect(moveOp.newIndex).toBe(0)
    })

    it('should throw error when block not found', () => {
      const operation: MoveOperation = {
        type: 'move',
        blockId: 'nonexistent',
        newParentId: null,
        newIndex: 0,
        timestamp: Date.now(),
      }

      expect(() => handler.invert(operation, initialState)).toThrow(
        'Cannot invert move: block nonexistent not found'
      )
    })
  })
})
