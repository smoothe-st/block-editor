/**
 * Handler for update operations
 * Updates block attributes
 */

import type {
  UpdateOperation,
  Operation,
  Document,
  EditorState,
  ValidationResult,
  ValidationError,
  BlockInstance,
  BlockAttributes,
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
 * UpdateOperationHandler handles updating block attributes
 *
 * @public
 */
export class UpdateOperationHandler
  implements OperationHandler<UpdateOperation>
{
  /**
   * Validate an update operation
   */
  public validate(
    operation: UpdateOperation,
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

    // Validate attributes object
    if (typeof operation.attributes !== 'object' || operation.attributes === null) {
      errors.push({
        code: 'invalid_attributes',
        message: 'Attributes must be an object',
        severity: 'error',
      })
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
    }
  }

  /**
   * Apply an update operation to a document
   */
  public apply(operation: UpdateOperation, document: Document): Document {
    const { blockId, attributes } = operation
    const block = asDocumentModel(document).getBlock(blockId)

    if (!block) {
      // Block doesn't exist, return document unchanged
      return document
    }

    // Update the block in the tree
    const updateTree = (blocks: BlockInstance[]): BlockInstance[] => {
      return blocks.map((b) => {
        if (b.id === blockId) {
          // Found the block to update
          return new Block(
            b.id,
            b.type,
            { ...b.attributes, ...attributes },
            b.children,
            b.innerHTML,
            b.index,
            b.parentId
          )
        } else if (b.children.length > 0) {
          // Recursively update children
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

    const newBlocks = updateTree(document.blocks)

    return new DocumentModel(
      document.id,
      newBlocks,
      document.meta,
      document.version
    )
  }

  /**
   * Invert an update operation for undo
   * Returns an update operation that restores the previous attributes
   */
  public invert(operation: UpdateOperation, state: EditorState): Operation {
    const block = asDocumentModel(state.document).getBlock(operation.blockId)

    if (!block) {
      throw new Error(`Cannot invert update: block ${operation.blockId} not found`)
    }

    // Extract only the attributes that were changed
    const changedKeys = Object.keys(operation.attributes)
    const prevAttributes: Partial<BlockAttributes> = {}

    for (const key of changedKeys) {
      if (key in block.attributes) {
        prevAttributes[key] = block.attributes[key]
      }
    }

    const updateOp: Operation = {
      type: 'update',
      blockId: operation.blockId,
      attributes: prevAttributes,
      timestamp: Date.now(),
    }

    return updateOp
  }
}
