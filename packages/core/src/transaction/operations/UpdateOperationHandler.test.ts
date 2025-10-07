/**
 * Tests for UpdateOperationHandler
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { UpdateOperationHandler } from './UpdateOperationHandler.js'
import { DocumentModel } from '../../document/Document.js'
import { Block } from '../../document/Block.js'
import type { UpdateOperation, EditorState } from '../../types/index.js'

describe('UpdateOperationHandler', () => {
  let handler: UpdateOperationHandler
  let initialState: EditorState

  beforeEach(() => {
    handler = new UpdateOperationHandler()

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
    it('should validate update of existing block', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'block-1',
        attributes: { alignment: 'center' },
        timestamp: Date.now(),
      }

      const result = handler.validate(operation, stateWithBlock)
      expect(result.valid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should fail validation when block does not exist', () => {
      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'nonexistent',
        attributes: { alignment: 'center' },
        timestamp: Date.now(),
      }

      const result = handler.validate(operation, initialState)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Block nonexistent not found')
    })

    it('should fail validation when attributes is null', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'block-1',
        // @ts-expect-error Testing invalid input
        attributes: null,
        timestamp: Date.now(),
      }

      const result = handler.validate(operation, stateWithBlock)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Attributes must be an object')
    })

    it('should fail validation when attributes is not an object', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'block-1',
        // @ts-expect-error Testing invalid input
        attributes: 'string',
        timestamp: Date.now(),
      }

      const result = handler.validate(operation, stateWithBlock)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Attributes must be an object')
    })
  })

  describe('apply', () => {
    it('should update block attributes', () => {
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

      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'block-1',
        attributes: { alignment: 'center' },
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlock)
      const updatedBlock = newDoc.getBlock('block-1')
      expect(updatedBlock?.attributes.alignment).toBe('center')
    })

    it('should merge new attributes with existing ones', () => {
      const block = new Block(
        'block-1',
        'paragraph',
        { alignment: 'left', color: 'black' },
        [],
        'Hello',
        0,
        null
      )
      const docWithBlock = new DocumentModel('doc-1', [block], {}, 0)

      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'block-1',
        attributes: { alignment: 'center' },
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlock)
      const updatedBlock = newDoc.getBlock('block-1')
      expect(updatedBlock?.attributes.alignment).toBe('center')
      expect(updatedBlock?.attributes.color).toBe('black') // Preserved
    })

    it('should add new attributes', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const docWithBlock = new DocumentModel('doc-1', [block], {}, 0)

      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'block-1',
        attributes: { alignment: 'center', color: 'red' },
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlock)
      const updatedBlock = newDoc.getBlock('block-1')
      expect(updatedBlock?.attributes.alignment).toBe('center')
      expect(updatedBlock?.attributes.color).toBe('red')
    })

    it('should update nested block', () => {
      const child = new Block('child-1', 'paragraph', {}, [], 'Child', 0, 'parent')
      const parent = new Block('parent', 'container', {}, [child], '', 0, null)
      const docWithParent = new DocumentModel('doc-1', [parent], {}, 0)

      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'child-1',
        attributes: { alignment: 'center' },
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithParent)
      const updatedChild = newDoc.getBlock('child-1')
      expect(updatedChild?.attributes.alignment).toBe('center')
    })

    it('should return unchanged document when block does not exist', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const docWithBlock = new DocumentModel('doc-1', [block], {}, 0)

      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'nonexistent',
        attributes: { alignment: 'center' },
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlock)
      expect(newDoc).toBe(docWithBlock)
    })

    it('should preserve block structure except attributes', () => {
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

      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'block-1',
        attributes: { alignment: 'center' },
        timestamp: Date.now(),
      }

      const newDoc = handler.apply(operation, docWithBlock)
      const updatedBlock = newDoc.getBlock('block-1')
      expect(updatedBlock?.id).toBe('block-1')
      expect(updatedBlock?.type).toBe('paragraph')
      expect(updatedBlock?.innerHTML).toBe('Hello')
      expect(updatedBlock?.index).toBe(0)
      expect(updatedBlock?.parentId).toBe(null)
    })
  })

  describe('invert', () => {
    it('should invert update with previous attribute value', () => {
      const block = new Block(
        'block-1',
        'paragraph',
        { alignment: 'left' },
        [],
        'Hello',
        0,
        null
      )
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'block-1',
        attributes: { alignment: 'center' },
        timestamp: Date.now(),
      }

      const invertedOp = handler.invert(operation, stateWithBlock)
      expect(invertedOp.type).toBe('update')
      const updateOp = invertedOp as UpdateOperation
      expect(updateOp.blockId).toBe('block-1')
      expect(updateOp.attributes.alignment).toBe('left')
    })

    it('should invert only changed attributes', () => {
      const block = new Block(
        'block-1',
        'paragraph',
        { alignment: 'left', color: 'black', fontSize: 16 },
        [],
        'Hello',
        0,
        null
      )
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'block-1',
        attributes: { alignment: 'center' },
        timestamp: Date.now(),
      }

      const invertedOp = handler.invert(operation, stateWithBlock)
      const updateOp = invertedOp as UpdateOperation
      expect(updateOp.attributes.alignment).toBe('left')
      expect(updateOp.attributes.color).toBeUndefined()
      expect(updateOp.attributes.fontSize).toBeUndefined()
    })

    it('should invert multiple attribute changes', () => {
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

      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'block-1',
        attributes: { alignment: 'center', color: 'red' },
        timestamp: Date.now(),
      }

      const invertedOp = handler.invert(operation, stateWithBlock)
      const updateOp = invertedOp as UpdateOperation
      expect(updateOp.attributes.alignment).toBe('left')
      expect(updateOp.attributes.color).toBe('black')
    })

    it('should handle new attribute addition', () => {
      const block = new Block('block-1', 'paragraph', {}, [], 'Hello', 0, null)
      const stateWithBlock: EditorState = {
        ...initialState,
        document: new DocumentModel('doc-1', [block], {}, 0),
      }

      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'block-1',
        attributes: { alignment: 'center' },
        timestamp: Date.now(),
      }

      const invertedOp = handler.invert(operation, stateWithBlock)
      const updateOp = invertedOp as UpdateOperation
      // When attribute didn't exist before, inversion should not include it
      expect(Object.keys(updateOp.attributes)).toHaveLength(0)
    })

    it('should throw error when block not found', () => {
      const operation: UpdateOperation = {
        type: 'update',
        blockId: 'nonexistent',
        attributes: { alignment: 'center' },
        timestamp: Date.now(),
      }

      expect(() => handler.invert(operation, initialState)).toThrow(
        'Cannot invert update: block nonexistent not found'
      )
    })
  })
})
