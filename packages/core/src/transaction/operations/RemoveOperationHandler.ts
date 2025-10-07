/**
 * Handler for remove operations
 * Removes a block from the document
 */

import type {
  RemoveOperation,
  Operation,
  Document,
  EditorState,
  ValidationResult,
  ValidationError,
  BlockInstance,
  SerializedBlock,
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
 * RemoveOperationHandler handles removing blocks from the document
 *
 * @public
 */
export class RemoveOperationHandler
  implements OperationHandler<RemoveOperation>
{
  /**
   * Validate a remove operation
   */
  public validate(
    operation: RemoveOperation,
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

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
    }
  }

  /**
   * Apply a remove operation to a document
   */
  public apply(operation: RemoveOperation, document: Document): Document {
    const { blockId} = operation
    const block = asDocumentModel(document).getBlock(blockId)

    if (!block) {
      // Block doesn't exist, return document unchanged
      return document
    }

    // Helper to update block indices after removal
    const updateIndices = (blocks: BlockInstance[], removedIndex: number): BlockInstance[] => {
      return blocks.map((b) => {
        if (b.index > removedIndex) {
          return new Block(
            b.id,
            b.type,
            b.attributes,
            b.children,
            b.innerHTML,
            b.index - 1,
            b.parentId
          )
        }
        return b
      })
    }

    let newBlocks: BlockInstance[]

    if (block.parentId === null) {
      // Remove from root level
      const filteredBlocks = document.blocks.filter((b) => b.id !== blockId)
      newBlocks = updateIndices(filteredBlocks, block.index)
    } else {
      // Remove from parent's children
      const updateTree = (blocks: BlockInstance[]): BlockInstance[] => {
        return blocks.map((b) => {
          if (b.id === block.parentId) {
            const filteredChildren = b.children.filter((c) => c.id !== blockId)
            const updatedChildren = updateIndices(filteredChildren, block.index)
            return new Block(
              b.id,
              b.type,
              b.attributes,
              updatedChildren,
              b.innerHTML,
              b.index,
              b.parentId
            )
          } else if (b.children.length > 0) {
            return new Block(
              b.id,
              b.type,
              b.attributes,
              updateTree(b.children),
              b.innerHTML,
              b.index,
              b.parentId
            )
          }
          return b
        })
      }

      newBlocks = updateTree(document.blocks)
    }

    return new DocumentModel(
      document.id,
      newBlocks,
      document.meta,
      document.version
    )
  }

  /**
   * Invert a remove operation for undo
   * Returns an insert operation that re-inserts the removed block
   */
  public invert(operation: RemoveOperation, state: EditorState): Operation {
    const block = asDocumentModel(state.document).getBlock(operation.blockId)

    if (!block) {
      throw new Error(`Cannot invert remove: block ${operation.blockId} not found`)
    }

    // Serialize the block to preserve it
    const serializeBlock = (b: BlockInstance): SerializedBlock => {
      const serialized: SerializedBlock = {
        id: b.id,
        type: b.type,
        attributes: b.attributes,
        innerHTML: b.innerHTML,
      }

      if (b.children.length > 0) {
        return { ...serialized, children: b.children.map(serializeBlock) }
      }

      return serialized
    }

    const insertOp: Operation = {
      type: 'insert',
      blockId: block.id,
      block: serializeBlock(block),
      parentId: block.parentId,
      index: block.index,
      timestamp: Date.now(),
    }

    return insertOp
  }
}
