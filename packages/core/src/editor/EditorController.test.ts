/**
 * Tests for EditorController
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { EditorController } from './EditorController.js'
import type { InsertOperation, UpdateOperation, Plugin } from '../types/index.js'

describe('EditorController', () => {
  let editor: EditorController

  beforeEach(() => {
    editor = new EditorController({
      document: {
        id: 'doc-1',
        blocks: [],
        meta: {},
        version: 0,
      },
      plugins: [],
    })
  })

  describe('initialization', () => {
    it('should initialize with empty document', () => {
      const state = editor.getState()
      expect(state.document.blocks).toHaveLength(0)
      expect(state.selection).toBeNull()
      expect(state.metadata.transactionCount).toBe(0)
    })

    it('should initialize with provided document', () => {
      const customEditor = new EditorController({
        document: {
          id: 'custom-doc',
          blocks: [],
          meta: { title: 'Test' },
          version: 1,
        },
        plugins: [],
      })

      const state = customEditor.getState()
      expect(state.document.id).toBe('custom-doc')
      expect(state.document.meta.title).toBe('Test')
    })

    it('should register built-in commands', () => {
      expect(editor.executeCommand('undo')).toBe(false) // No history yet
      // Command exists but returns false because nothing to undo
    })

    it('should initialize plugins', async () => {
      const initSpy = vi.fn()
      const plugin: Plugin = {
        name: 'test-plugin',
        version: '1.0.0',
        init: initSpy,
      }

      const editorWithPlugin = new EditorController({
        document: {
          id: 'doc-1',
          blocks: [],
          meta: {},
          version: 0,
        },
        plugins: [plugin],
      })

      // Wait for async init
      await new Promise((resolve) => setTimeout(resolve, 10))

      expect(initSpy).toHaveBeenCalledWith(editorWithPlugin)
    })
  })

  describe('dispatch', () => {
    it('should apply insert operation', async () => {
      await editor.dispatch({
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
      })

      const state = editor.getState()
      expect(state.document.blocks).toHaveLength(1)
      expect(state.document.blocks[0]?.id).toBe('block-1')
      expect(state.metadata.transactionCount).toBe(1)
    })

    it('should emit state:change event', async () => {
      const listener = vi.fn()
      editor.on('state:change', listener)

      await editor.dispatch({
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
      })

      expect(listener).toHaveBeenCalled()
      const eventData = listener.mock.calls[0]?.[0]
      expect(eventData.newState.document.blocks).toHaveLength(1)
    })

    it('should emit transaction:before event', async () => {
      const listener = vi.fn()
      editor.on('transaction:before', listener)

      await editor.dispatch({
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
      })

      expect(listener).toHaveBeenCalled()
    })

    it('should emit transaction:after event', async () => {
      const listener = vi.fn()
      editor.on('transaction:after', listener)

      await editor.dispatch({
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
      })

      expect(listener).toHaveBeenCalled()
      const eventData = listener.mock.calls[0]?.[0]
      expect(eventData.newState.document.blocks).toHaveLength(1)
    })

    it('should emit block:insert event', async () => {
      const listener = vi.fn()
      editor.on('block:insert', listener)

      await editor.dispatch({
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
      })

      expect(listener).toHaveBeenCalled()
      const eventData = listener.mock.calls[0]?.[0]
      expect(eventData.blockId).toBe('block-1')
    })

    it('should cancel transaction when transaction:before returns false', async () => {
      editor.on('transaction:before', () => false)

      const initialState = editor.getState()

      await editor.dispatch({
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
      })

      const newState = editor.getState()
      expect(newState).toEqual(initialState)
      expect(newState.document.blocks).toHaveLength(0)
    })

    it('should reject invalid transactions', async () => {
      await expect(
        editor.dispatch({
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
        })
      ).rejects.toThrow()
    })

    it('should add transaction to history', async () => {
      await editor.dispatch({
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
      })

      expect(editor.executeCommand('undo')).toBe(true)
      const state = editor.getState()
      expect(state.document.blocks).toHaveLength(0)
    })

    it('should not add transaction to history when addToHistory is false', async () => {
      await editor.dispatch({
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
      })

      expect(editor.executeCommand('undo')).toBe(false)
      const state = editor.getState()
      expect(state.document.blocks).toHaveLength(1)
    })
  })

  describe('getState', () => {
    it('should return current editor state', () => {
      const state = editor.getState()
      expect(state).toHaveProperty('document')
      expect(state).toHaveProperty('selection')
      expect(state).toHaveProperty('metadata')
    })

    it('should return updated state after transaction', async () => {
      const initialState = editor.getState()
      expect(initialState.metadata.transactionCount).toBe(0)

      await editor.dispatch({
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
      })

      const newState = editor.getState()
      expect(newState.metadata.transactionCount).toBe(1)
      expect(newState.metadata.lastModified).toBeGreaterThan(
        initialState.metadata.lastModified
      )
    })
  })

  describe('on/off/emit', () => {
    it('should subscribe to events', () => {
      const listener = vi.fn()
      editor.on('state:change', listener)

      editor.emit('state:change', {
        newState: editor.getState(),
        oldState: editor.getState(),
      })

      expect(listener).toHaveBeenCalled()
    })

    it('should unsubscribe from events', () => {
      const listener = vi.fn()
      const unsubscribe = editor.on('state:change', listener)

      unsubscribe()

      editor.emit('state:change', {
        newState: editor.getState(),
        oldState: editor.getState(),
      })

      expect(listener).not.toHaveBeenCalled()
    })
  })

  describe('registerCommand', () => {
    it('should register custom command', () => {
      const handler = vi.fn(() => true)
      editor.registerCommand({
        name: 'custom',
        description: 'Custom command',
        handler,
      })

      editor.executeCommand('custom')
      expect(handler).toHaveBeenCalled()
    })

    it('should not allow overriding built-in commands', () => {
      expect(() =>
        editor.registerCommand({
          name: 'undo',
          description: 'Custom undo',
          handler: vi.fn(() => true),
        })
      ).toThrow()
    })
  })

  describe('executeCommand', () => {
    it('should execute registered command', () => {
      const handler = vi.fn(() => true)
      editor.registerCommand({
        name: 'custom',
        description: 'Custom command',
        handler,
      })

      const result = editor.executeCommand('custom', 'arg1', 'arg2')
      expect(result).toBe(true)
      expect(handler).toHaveBeenCalledWith(editor, 'arg1', 'arg2')
    })

    it('should return false for non-existent command', () => {
      const result = editor.executeCommand('nonexistent')
      expect(result).toBe(false)
    })
  })

  describe('destroy', () => {
    it('should clean up resources', async () => {
      const shutdownSpy = vi.fn()
      const plugin: Plugin = {
        name: 'test-plugin',
        version: '1.0.0',
        shutdown: shutdownSpy,
      }

      const editorWithPlugin = new EditorController({
        document: {
          id: 'doc-1',
          blocks: [],
          meta: {},
          version: 0,
        },
        plugins: [plugin],
      })

      await editorWithPlugin.destroy()
      expect(shutdownSpy).toHaveBeenCalled()
    })

    it('should clear event listeners', async () => {
      const listener = vi.fn()
      editor.on('state:change', listener)

      await editor.destroy()

      // Try to emit event after destroy
      await editor.emit('state:change', {
        newState: editor.getState(),
        oldState: editor.getState(),
      })

      expect(listener).not.toHaveBeenCalled()
    })

    it('should prevent further operations after destroy', async () => {
      await editor.destroy()

      await expect(
        editor.dispatch({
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
        })
      ).rejects.toThrow('Editor has been destroyed')
    })
  })

  describe('integration with commands', () => {
    it('should support undo/redo through commands', async () => {
      // Insert a block
      await editor.dispatch({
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
      })

      expect(editor.getState().document.blocks).toHaveLength(1)

      // Undo
      editor.executeCommand('undo')
      expect(editor.getState().document.blocks).toHaveLength(0)

      // Redo
      editor.executeCommand('redo')
      expect(editor.getState().document.blocks).toHaveLength(1)
    })

    it('should support insertBlock command', async () => {
      const result = editor.executeCommand('insertBlock', {
        blockId: 'block-1',
        block: {
          id: 'block-1',
          type: 'paragraph',
          attributes: {},
          innerHTML: 'Hello',
        },
        parentId: null,
        index: 0,
      })

      expect(result).toBe(true)
      expect(editor.getState().document.blocks).toHaveLength(1)
    })

    it('should support updateBlock command', async () => {
      // First insert a block
      await editor.dispatch({
        operations: [
          {
            type: 'insert',
            blockId: 'block-1',
            block: {
              id: 'block-1',
              type: 'paragraph',
              attributes: { color: 'black' },
              innerHTML: 'Hello',
            },
            parentId: null,
            index: 0,
            timestamp: Date.now(),
          } satisfies InsertOperation,
        ],
        timestamp: Date.now(),
      })

      // Update the block
      const result = editor.executeCommand('updateBlock', 'block-1', {
        color: 'red',
      })

      expect(result).toBe(true)
      const block = editor.getState().document.getBlock('block-1')
      expect(block?.attributes.color).toBe('red')
    })

    it('should support removeBlock command', async () => {
      // Insert a block
      await editor.dispatch({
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
      })

      // Remove the block
      const result = editor.executeCommand('removeBlock', 'block-1')
      expect(result).toBe(true)
      expect(editor.getState().document.blocks).toHaveLength(0)
    })

    it('should support moveBlock command', async () => {
      // Insert two blocks
      await editor.dispatch({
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
      })

      // Move first block to second position
      const result = editor.executeCommand('moveBlock', 'block-1', null, 1)
      expect(result).toBe(true)

      const blocks = editor.getState().document.blocks
      expect(blocks[0]?.id).toBe('block-2')
      expect(blocks[1]?.id).toBe('block-1')
    })
  })
})
