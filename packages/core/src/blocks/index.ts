/**
 * Block system exports
 */

export { BlockRegistry } from './BlockRegistry.js'
export type {
  AttributeSource,
  AttributeDefinition,
  BlockSupports,
  BlockTransform,
  BlockVariation,
  ValidationContext,
  ValidationError,
  ValidationWarning,
  ValidationFix,
  ValidationResult,
  BlockConfiguration,
  BlockCategory,
  BlockAttributes,
} from './types.js'

// Built-in blocks
export {
  paragraphBlock,
  headingBlock,
  listBlock,
  imageBlock,
  quoteBlock,
  codeBlock,
  builtInBlocks,
} from './definitions/index.js'
export type {
  ParagraphAttributes,
  HeadingAttributes,
  ListAttributes,
  ImageAttributes,
  QuoteAttributes,
  CodeAttributes,
} from './definitions/index.js'
