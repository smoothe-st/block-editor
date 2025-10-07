/**
 * Operation handler interface
 * Defines contract for validating, applying, and inverting operations
 */

import type {
  Operation,
  Document,
  ValidationResult,
  EditorState,
} from '../../types/index.js'

/**
 * Base interface for operation handlers
 * Each operation type implements this interface
 *
 * @public
 */
export interface OperationHandler<T extends Operation = Operation> {
  /**
   * Validate an operation against current state
   *
   * @param operation - Operation to validate
   * @param state - Current editor state
   * @returns Validation result with errors if invalid
   */
  validate(operation: T, state: EditorState): ValidationResult

  /**
   * Apply an operation to a document
   *
   * @param operation - Operation to apply
   * @param document - Current document
   * @returns New document with operation applied
   */
  apply(operation: T, document: Document): Document

  /**
   * Invert an operation for undo
   *
   * @param operation - Operation to invert
   * @param state - State before operation was applied
   * @returns Inverted operation
   */
  invert(operation: T, state: EditorState): Operation
}
