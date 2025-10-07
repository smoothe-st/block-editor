/**
 * Tests for InsertOperationHandler
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { InsertOperationHandler } from './InsertOperationHandler.js'
import { DocumentModel } from '../../document/Document.js'
import { Block } from '../../document/Block.js'
import type { InsertOperation, EditorState } from '../../types/index.js'

describe('InsertOperationHandler', () => {
  let handler: InsertOperationHandler
  let initialState: EditorState

  beforeEach(() => {
    handler = new InsertOperationHandler()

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
    it('should validate insert at root level', () => {
      const operation: InsertOperation = {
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
      }

      const result = handler.validate(operation, initialState)
      expect(result.valid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should fail validation when parent does not exist', () => {
      const operation: InsertOperation = {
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
      }

      const result = handler.validate(operation, initialState)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Parent block nonexistent not found')
    })

    it('should fail validation when block ID already exists', () => {
      const existingBlock = new Block(
        'block-1',
        'paragraph',
        {},
        [],
        'Existing',
        0,
        null
      )
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [existingBlock], {}, 0),
      }

      const operation: InsertOperation = {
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
      }

      const result = handler.validate(operation, stateWithBlock)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Block with id block-1 already exists')
    })

    it('should fail validation for negative index', () => {
      const operation: InsertOperation = {
        type: 'insert',
        blockId: 'block-1',
        block: {
          id: 'block-1',
          type: 'paragraph',
          attributes: {},
          innerHTML: 'Hello',
        },
        parentId: null,
        index: -1,
        timestamp: Date.now(),
      }

      const result = handler.validate(operation, initialState)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Invalid index -1, must be >= 0')
    })

    it('should fail validation when block type is missing', () => {
      const operation: InsertOperation = {
        type: 'insert',
        blockId: 'block-1',
        block: {
          id: 'block-1',
          type: '',
          attributes: {},
          innerHTML: 'Hello',
        },
        parentId: null,
        index: 0,
        timestamp: Date.now(),
      }

      const result = handler.validate(operation, initialState)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Block must have id and type')
    })
  })

  describe('apply', () => {
    it('should insert block at root level', () => {
      const operation: InsertOperation = {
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
      }

      const newDoc = handler.apply(operation, initialState.document)
      expect(newDoc.blocks).toHaveLength(1)
      expect(newDoc.blocks[0]?.id).toBe('block-1')
      expect(newDoc.blocks[0]?.innerHTML).toBe('Hello')
      expect(newDoc.blocks[0]?.index).toBe(0)
      expect(newDoc.blocks[0]?.parentId).toBe(null)
    })

    it('should insert block at specific index', () => {
      const block1 = new Block('block-1', 'paragraph', {}, [], 'First', 0, null)
      const block2 = new Block('block-2', 'paragraph', {}, [], 'Third', 1, null)
      const docWithBlocks = new DocumentModel('doc-1', [block1, block2], {}, 0)

      const operation: InsertOperation = {
        type: 'insert',
        blockId: 'block-3',
        block: {
          id: 'block-3',
          type: 'paragraph',
          attributes: {},
          innerHTML: 'Second',
        },
        parentId: null,
        index: 1,
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlocks)
      expect(newDoc.blocks).toHaveLength(3)
      expect(newDoc.blocks[0]?.id).toBe('block-1')
      expect(newDoc.blocks[0]?.index).toBe(0)
      expect(newDoc.blocks[1]?.id).toBe('block-3')
      expect(newDoc.blocks[1]?.index).toBe(1)
      expect(newDoc.blocks[2]?.id).toBe('block-2')
      expect(newDoc.blocks[2]?.index).toBe(2) // Index updated
    })

    it('should insert block as child of parent', () => {
      const parent = new Block('parent', 'container', {}, [], '', 0, null)
      const docWithParent = new DocumentModel('doc-1', [parent], {}, 0)

      const operation: InsertOperation = {
        type: 'insert',
        blockId: 'child-1',
        block: {
          id: 'child-1',
          type: 'paragraph',
          attributes: {},
          innerHTML: 'Child',
        },
        parentId: 'parent',
        index: 0,
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithParent)
      const updatedParent = newDoc.getBlock('parent')
      expect(updatedParent?.children).toHaveLength(1)
      expect(updatedParent?.children[0]?.id).toBe('child-1')
      expect(updatedParent?.children[0]?.parentId).toBe('parent')
    })

    it('should insert block with nested children', () => {
      const operation: InsertOperation = {
        type: 'insert',
        blockId: 'block-1',
        block: {
          id: 'block-1',
          type: 'container',
          attributes: {},
          innerHTML: '',
          children: [
            {
              id: 'child-1',
              type: 'paragraph',
              attributes: {},
              innerHTML: 'Nested',
            },
          ],
        },
        parentId: null,
        index: 0,
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, initialState.document)
      const insertedBlock = newDoc.getBlock('block-1')
      expect(insertedBlock?.children).toHaveLength(1)
      expect(insertedBlock?.children[0]?.id).toBe('child-1')
      expect(insertedBlock?.children[0]?.parentId).toBe('block-1')
    })

    it('should update indices of subsequent blocks', () => {
      const block1 = new Block('block-1', 'paragraph', {}, [], 'First', 0, null)
      const block2 = new Block('block-2', 'paragraph', {}, [], 'Second', 1, null)
      const block3 = new Block('block-3', 'paragraph', {}, [], 'Third', 2, null)
      const docWithBlocks = new DocumentModel('doc-1', [block1, block2, block3], {}, 0)

      const operation: InsertOperation = {
        type: 'insert',
        blockId: 'block-4',
        block: {
          id: 'block-4',
          type: 'paragraph',
          attributes: {},
          innerHTML: 'New',
        },
        parentId: null,
        index: 1,
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlocks)
      expect(newDoc.blocks).toHaveLength(4)
      expect(newDoc.blocks[0]?.index).toBe(0) // Unchanged
      expect(newDoc.blocks[1]?.index).toBe(1) // New block
      expect(newDoc.blocks[2]?.index).toBe(2) // Shifted
      expect(newDoc.blocks[3]?.index).toBe(3) // Shifted
    })
  })

  describe('invert', () => {
    it('should invert to remove operation', () => {
      const operation: InsertOperation = {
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
      }

      const invertedOp = handler.invert(operation, initialState)
      expect(invertedOp.type).toBe('remove')
      expect(invertedOp.blockId).toBe('block-1')
    })
  })
})
