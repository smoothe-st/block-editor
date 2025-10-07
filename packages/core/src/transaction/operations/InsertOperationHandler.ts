/**
 * Handler for insert operations
 * Inserts a block at a specific position
 */

import type {
  InsertOperation,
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
 * InsertOperationHandler handles inserting blocks into the document
 *
 * @public
 */
export class InsertOperationHandler
  implements OperationHandler<InsertOperation>
{
  /**
   * Validate an insert operation
   */
  public validate(
    operation: InsertOperation,
    state: EditorState
  ): ValidationResult {
    const errors: ValidationError[] = []

    // Validate parent exists if specified
    if (operation.parentId !== null) {
      const parent = asDocumentModel(state.document).getBlock(operation.parentId)
      if (!parent) {
        errors.push({
          code: 'parent_not_found',
          message: `Parent block ${operation.parentId} not found`,
          severity: 'error',
        })
      }
    }

    // Validate block structure
    if (!operation.blockId || !operation.block.type) {
      errors.push({
        code: 'invalid_block',
        message: 'Block must have id and type',
        severity: 'error',
      })
    }

    // Validate index is non-negative
    if (operation.index < 0) {
      errors.push({
        code: 'invalid_index',
        message: `Invalid index ${operation.index}, must be >= 0`,
        severity: 'error',
      })
    }

    // Check if block ID already exists
    const existingBlock = asDocumentModel(state.document).getBlock(operation.blockId)
    if (existingBlock) {
      errors.push({
        code: 'duplicate_block_id',
        message: `Block with id ${operation.blockId} already exists`,
        severity: 'error',
      })
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
    }
  }

  /**
   * Apply an insert operation to a document
   */
  public apply(operation: InsertOperation, document: Document): Document {
    const { blockId, block, parentId, index } = operation

    // Convert SerializedBlock to BlockInstance
    const deserializeBlock = (
      serialized: typeof block,
      parentBlockId: string | null,
      blockIndex: number
    ): BlockInstance => {
      const children = serialized.children
        ? serialized.children.map((child, i) =>
            deserializeBlock(child, serialized.id, i)
          )
        : []

      return new Block(
        serialized.id,
        serialized.type,
        serialized.attributes,
        children,
        serialized.innerHTML ?? '',
        blockIndex,
        parentBlockId
      )
    }

    const newBlock = deserializeBlock(block, parentId, index)

    // Helper to update block indices
    const updateIndices = (blocks: BlockInstance[], fromIndex: number): BlockInstance[] => {
      return blocks.map((b) => {
        if (b.index >= fromIndex) {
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
    }

    let newBlocks: BlockInstance[]

    if (parentId === null) {
      // Insert at root level
      const updatedBlocks = updateIndices(document.blocks, index)
      newBlocks = [
        ...updatedBlocks.slice(0, index),
        newBlock,
        ...updatedBlocks.slice(index),
      ]
    } else {
      // Insert as child of parent block
      const updateTree = (blocks: BlockInstance[]): BlockInstance[] => {
        return blocks.map((b) => {
          if (b.id === parentId) {
            const updatedChildren = updateIndices(b.children, index)
            const newChildren = [
              ...updatedChildren.slice(0, index),
              newBlock,
              ...updatedChildren.slice(index),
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
   * Invert an insert operation for undo
   * Returns a remove operation that removes the inserted block
   */
  public invert(operation: InsertOperation, state: EditorState): Operation {
    const removeOp: Operation = {
      type: 'remove',
      blockId: operation.blockId,
      timestamp: Date.now(),
    }

    return removeOp
  }
}
