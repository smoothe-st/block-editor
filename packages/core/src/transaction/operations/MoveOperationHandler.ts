/**
 * Handler for move operations
 * Moves a block to a new position (different parent or index)
 */

import type {
  MoveOperation,
  Operation,
  Document,
  EditorState,
  ValidationResult,
  ValidationError,
  BlockInstance,
} from '../../types/index.js'
import type { OperationHandler } from './OperationHandler.js'
import { DocumentModel } from '../../document/Document.js'
import { Block } from '../../document/Block.js'

/**
 * Helper to cast Document to DocumentModel
 */
function asDocumentModel(doc: Document): DocumentModel {
  return doc as DocumentModel
}

/**
 * MoveOperationHandler handles moving blocks to new positions
 *
 * @public
 */
export class MoveOperationHandler implements OperationHandler<MoveOperation> {
  /**
   * Validate a move operation
   */
  public validate(
    operation: MoveOperation,
    state: EditorState
  ): ValidationResult {
    const errors: ValidationError[] = []

    // Validate block exists
    const block = asDocumentModel(state.document).getBlock(operation.blockId)
    if (!block) {
      errors.push({
        code: 'block_not_found',
        message: `Block ${operation.blockId} not found`,
        severity: 'error',
      })
    }

    // Validate new parent exists if specified
    if (operation.newParentId !== null) {
      const newParent = asDocumentModel(state.document).getBlock(operation.newParentId)
      if (!newParent) {
        errors.push({
          code: 'parent_not_found',
          message: `New parent block ${operation.newParentId} not found`,
          severity: 'error',
        })
      }

      // Prevent moving a block into itself
      if (operation.newParentId === operation.blockId) {
        errors.push({
          code: 'invalid_move',
          message: 'Cannot move a block into itself',
          severity: 'error',
        })
      }

      // Prevent moving a block into its own descendants
      if (block && asDocumentModel(state.document).isAncestor(operation.blockId, operation.newParentId)) {
        errors.push({
          code: 'invalid_move',
          message: 'Cannot move a block into its own descendants',
          severity: 'error',
        })
      }
    }

    // Validate index is non-negative
    if (operation.newIndex < 0) {
      errors.push({
        code: 'invalid_index',
        message: `Invalid index ${operation.newIndex}, must be >= 0`,
        severity: 'error',
      })
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
    }
  }

  /**
   * Apply a move operation to a document
   */
  public apply(operation: MoveOperation, document: Document): Document {
    const { blockId, newParentId, newIndex } = operation
    const block = asDocumentModel(document).getBlock(blockId)

    if (!block) {
      // Block doesn't exist, return document unchanged
      return document
    }

    // First, remove the block from its current location
    const removeBlock = (blocks: BlockInstance[], targetId: string): [BlockInstance[], BlockInstance | null] => {
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i]
        if (!b) continue
        if (b.id === targetId) {
          // Found it, remove and return
          const removed = b
          const remaining = [
            ...blocks.slice(0, i),
            ...blocks.slice(i + 1).map((rb) =>
              new Block(
                rb.id,
                rb.type,
                rb.attributes,
                rb.children,
                rb.innerHTML,
                rb.index - 1, // Adjust indices
                rb.parentId
              )
            ),
          ]
          return [remaining, removed]
        } else if (b.children.length > 0) {
          const [newChildren, removed] = removeBlock(b.children, targetId)
          if (removed) {
            const updated = new Block(
              b.id,
              b.type,
              b.attributes,
              newChildren,
              b.innerHTML,
              b.index,
              b.parentId
            )
            const newBlocks = blocks.map((bl) => (bl.id === b.id ? updated : bl))
            return [newBlocks, removed]
          }
        }
      }
      return [blocks, null]
    }

    // Remove from old location
    const [blocksAfterRemove, removedBlock] = removeBlock(document.blocks, blockId)

    if (!removedBlock) {
      // Shouldn't happen, but return unchanged if block not found
      return document
    }

    // Insert at new location with updated parentId and index
    const insertBlock = (
      blocks: BlockInstance[],
      blockToInsert: BlockInstance,
      targetParentId: string | null,
      targetIndex: number
    ): BlockInstance[] => {
      if (targetParentId === null) {
        // Insert at root level
        const updatedBlocks = blocks.map((b) => {
          if (b.index >= targetIndex) {
            return new Block(
              b.id,
              b.type,
              b.attributes,
              b.children,
              b.innerHTML,
              b.index + 1,
              b.parentId
            )
          }
          return b
        })

        const movedBlock = new Block(
          blockToInsert.id,
          blockToInsert.type,
          blockToInsert.attributes,
          blockToInsert.children,
          blockToInsert.innerHTML,
          targetIndex,
          targetParentId
        )

        return [
          ...updatedBlocks.slice(0, targetIndex),
          movedBlock,
          ...updatedBlocks.slice(targetIndex),
        ]
      } else {
        // Insert as child of target parent
        return blocks.map((b) => {
          if (b.id === targetParentId) {
            const updatedChildren = b.children.map((c) => {
              if (c.index >= targetIndex) {
                return new Block(
                  c.id,
                  c.type,
                  c.attributes,
                  c.children,
                  c.innerHTML,
                  c.index + 1,
                  c.parentId
                )
              }
              return c
            })

            const movedBlock = new Block(
              blockToInsert.id,
              blockToInsert.type,
              blockToInsert.attributes,
              blockToInsert.children,
              blockToInsert.innerHTML,
              targetIndex,
              targetParentId
            )

            const newChildren = [
              ...updatedChildren.slice(0, targetIndex),
              movedBlock,
              ...updatedChildren.slice(targetIndex),
            ]

            return new Block(
              b.id,
              b.type,
              b.attributes,
              newChildren,
              b.innerHTML,
              b.index,
              b.parentId
            )
          } else if (b.children.length > 0) {
            return new Block(
              b.id,
              b.type,
              b.attributes,
              insertBlock(b.children, blockToInsert, targetParentId, targetIndex),
              b.innerHTML,
              b.index,
              b.parentId
            )
          }
          return b
        })
      }
    }

    const newBlocks = insertBlock(blocksAfterRemove, removedBlock, newParentId, newIndex)

    return new DocumentModel(
      document.id,
      newBlocks,
      document.meta,
      document.version
    )
  }

  /**
   * Invert a move operation for undo
   * Returns a move operation that restores the previous position
   */
  public invert(operation: MoveOperation, state: EditorState): Operation {
    const block = asDocumentModel(state.document).getBlock(operation.blockId)

    if (!block) {
      throw new Error(`Cannot invert move: block ${operation.blockId} not found`)
    }

    const moveOp: Operation = {
      type: 'move',
      blockId: operation.blockId,
      newParentId: block.parentId,
      newIndex: block.index,
      timestamp: Date.now(),
    }

    return moveOp
  }
}
