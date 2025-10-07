// Export all types
export type * from './types/index.js'

// Export document classes
export { DocumentModel } from './document/Document.js'
export { Block } from './document/Block.js'

// Export serialization
export {
  serializeToHTML,
  parseFromHTML,
  serializeToJSON,
} from './document/serializer.js'

// Export editor controller
export { EditorController } from './editor/index.js'

// Export events
export { EventEmitter } from './events/index.js'

// Export transactions
export { TransactionProcessor, createTransaction } from './transaction/index.js'

// Export history
export { HistoryManager } from './history/index.js'
export type { HistoryConfig, HistoryStats } from './history/index.js'

// Export commands
export { CommandRegistry, builtInCommands, registerBuiltInCommands } from './commands/index.js'

// Export utilities
export { generateId } from './utils/id.js'

// Export block system
export { BlockRegistry } from './blocks/BlockRegistry.js'
export {
  builtInBlocks,
  paragraphBlock,
  headingBlock,
  listBlock,
  imageBlock,
  quoteBlock,
  codeBlock,
} from './blocks/definitions/index.js'
export type {
  ParagraphAttributes,
  HeadingAttributes,
  ListAttributes,
  ImageAttributes,
  QuoteAttributes,
  CodeAttributes,
} from './blocks/definitions/index.js'
