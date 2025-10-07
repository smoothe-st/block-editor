/**
 * Built-in editor commands
 * Provides undo, redo, and basic block operations
 */

import type { CommandDefinition, SerializedBlock, Document } from '../types/index.js'
import type { EditorController } from '../editor/EditorController.js'
import type { DocumentModel } from '../document/Document.js'
import { generateId } from '../utils/id.js'
import { createTransaction } from '../transaction/utils.js'

/**
 * Built-in commands for the editor
 *
 * @public
 */
export const builtInCommands: readonly CommandDefinition[] = [
  /**
   * Undo command
   */
  {
    name: 'undo',
    handler: async (editor: unknown) => {
      const ed = editor as EditorController
      const transaction = ed.getHistoryManager().undo()
      if (transaction) {
        // Invert the transaction and apply it
        const inverted = ed
          .getTransactionProcessor()
          .invert(transaction, ed.getState())

        // Don't add inverted transaction to history
        const invertedWithMeta = {
          ...inverted,
          meta: { ...inverted.meta, addToHistory: false, source: 'history' },
        }

        return await ed.dispatch(invertedWithMeta)
      }
      return false
    },
    description: 'Undo the last action',
    keybinding: 'Ctrl+Z',
    when: (editor: unknown) => {
      const ed = editor as EditorController
      return ed.getHistoryManager().canUndo()
    },
  },

  /**
   * Redo command
   */
  {
    name: 'redo',
    handler: async (editor: unknown) => {
      const ed = editor as EditorController
      const transaction = ed.getHistoryManager().redo()
      if (transaction) {
        // Don't add redo transaction to history
        const transactionWithMeta = {
          ...transaction,
          meta: { ...transaction.meta, addToHistory: false, source: 'history' },
        }

        return await ed.dispatch(transactionWithMeta)
      }
      return false
    },
    description: 'Redo the last undone action',
    keybinding: 'Ctrl+Shift+Z',
    when: (editor: unknown) => {
      const ed = editor as EditorController
      return ed.getHistoryManager().canRedo()
    },
  },

  /**
   * Insert block command
   */
  {
    name: 'insertBlock',
    handler: async (
      editor: unknown,
      blockType: unknown,
      attributes: unknown = {},
      parentId: unknown = null,
      index: unknown = 0
    ) => {
      const ed = editor as EditorController

      if (typeof blockType !== 'string') {
        console.error('insertBlock: blockType must be a string')
        return false
      }

      const blockId = generateId()

      const block: SerializedBlock = {
        id: blockId,
        type: blockType,
        attributes: attributes as Record<string, unknown>,
      }

      const transaction = createTransaction([
        {
          type: 'insert',
          blockId,
          block,
          parentId: parentId as string | null,
          index: index as number,
          timestamp: Date.now(),
        },
      ])

      return await ed.dispatch(transaction)
    },
    description: 'Insert a new block',
  },

  /**
   * Remove block command
   */
  {
    name: 'removeBlock',
    handler: async (editor: unknown, blockId: unknown) => {
      const ed = editor as EditorController

      if (typeof blockId !== 'string') {
        console.error('removeBlock: blockId must be a string')
        return false
      }

      const block = (ed.getDocument() as DocumentModel).getBlock(blockId)
      if (!block) {
        console.error(`removeBlock: block ${blockId} not found`)
        return false
      }

      const transaction = createTransaction([
        {
          type: 'remove',
          blockId,
          timestamp: Date.now(),
        },
      ])

      return await ed.dispatch(transaction)
    },
    description: 'Remove a block',
  },

  /**
   * Update block command
   */
  {
    name: 'updateBlock',
    handler: async (editor: unknown, blockId: unknown, attributes: unknown) => {
      const ed = editor as EditorController

      if (typeof blockId !== 'string') {
        console.error('updateBlock: blockId must be a string')
        return false
      }

      if (typeof attributes !== 'object' || attributes === null) {
        console.error('updateBlock: attributes must be an object')
        return false
      }

      const block = (ed.getDocument() as DocumentModel).getBlock(blockId)
      if (!block) {
        console.error(`updateBlock: block ${blockId} not found`)
        return false
      }

      const transaction = createTransaction([
        {
          type: 'update',
          blockId,
          attributes: attributes as Record<string, unknown>,
          timestamp: Date.now(),
        },
      ])

      return await ed.dispatch(transaction)
    },
    description: 'Update a block',
  },

  /**
   * Move block command
   */
  {
    name: 'moveBlock',
    handler: async (
      editor: unknown,
      blockId: unknown,
      newParentId: unknown,
      newIndex: unknown
    ) => {
      const ed = editor as EditorController

      if (typeof blockId !== 'string') {
        console.error('moveBlock: blockId must be a string')
        return false
      }

      if (typeof newIndex !== 'number') {
        console.error('moveBlock: newIndex must be a number')
        return false
      }

      const block = (ed.getDocument() as DocumentModel).getBlock(blockId)
      if (!block) {
        console.error(`moveBlock: block ${blockId} not found`)
        return false
      }

      const transaction = createTransaction([
        {
          type: 'move',
          blockId,
          newParentId: newParentId as string | null,
          newIndex,
          timestamp: Date.now(),
        },
      ])

      return await ed.dispatch(transaction)
    },
    description: 'Move a block to a new position',
  },
]

/**
 * Register all built-in commands to an editor
 *
 * @param editor - Editor instance
 *
 * @public
 */
export function registerBuiltInCommands(editor: EditorController): void {
  for (const command of builtInCommands) {
    editor.registerCommand(command)
  }
}
