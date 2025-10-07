/**
 * Core type definitions for the block editor
 * Based on Gutenberg patterns but framework-agnostic
 */

// Import block types for internal use
import type { BlockConfiguration as BlockConfigurationType } from '../blocks/types.js'

// ============================================================================
// Block Types
// ============================================================================

/**
 * Unique identifier for blocks
 */
export type BlockId = string

/**
 * Block type identifier (e.g., 'core/paragraph', 'core/heading')
 */
export type BlockType = string

/**
 * Generic attributes object for blocks
 */
export type BlockAttributes = Record<string, unknown>

/**
 * Block instance representing a single block in the document
 * Similar to Gutenberg's BlockInstance but more strongly typed
 */
export interface BlockInstance<T extends BlockAttributes = BlockAttributes> {
  /** Unique identifier for this block instance */
  readonly id: BlockId

  /** Block type identifier */
  readonly type: BlockType

  /** Block attributes (configuration) */
  readonly attributes: T

  /** Child blocks (for nested structures) */
  readonly children: BlockInstance[]

  /** HTML content (for serialization) */
  readonly innerHTML: string

  /** Position in parent's children array */
  readonly index: number

  /** Parent block ID (null for root blocks) */
  readonly parentId: BlockId | null
}

/**
 * Alias for BlockInstance for convenience
 */
export type Block<T extends BlockAttributes = BlockAttributes> = BlockInstance<T>

// Re-export comprehensive block types from blocks module
export type {
  AttributeSource,
  AttributeDefinition,
  BlockConfiguration,
  BlockSupports,
  BlockTransform,
  BlockVariation,
  BlockCategory,
  ValidationResult,
  ValidationError,
  ValidationContext,
} from '../blocks/types.js'

// ============================================================================
// Document Types
// ============================================================================

/**
 * Document model representing the entire editor content
 * Tree structure of blocks with metadata
 */
export interface Document {
  /** Unique document identifier */
  readonly id: string

  /** Root blocks */
  readonly blocks: BlockInstance[]

  /** Document-level metadata */
  readonly meta: DocumentMeta

  /** Document version (for migrations) */
  readonly version: number

  /** Creation timestamp */
  readonly createdAt: number

  /** Last update timestamp */
  readonly updatedAt: number
}

/**
 * Document metadata
 */
export interface DocumentMeta {
  readonly title?: string
  readonly author?: string
  readonly tags?: readonly string[]
  readonly custom?: Record<string, unknown>
}

/**
 * Serialized document format (JSON)
 * For persistence and transport
 */
export interface SerializedDocument {
  readonly version: number
  readonly blocks: SerializedBlock[]
  readonly meta: DocumentMeta
}

/**
 * Serialized block format
 */
export interface SerializedBlock {
  readonly id: BlockId
  readonly type: BlockType
  readonly attributes: BlockAttributes
  readonly children?: SerializedBlock[]
  readonly innerHTML?: string
}

// ============================================================================
// Selection Types
// ============================================================================

/**
 * Selection position in document
 */
export interface Position {
  readonly blockId: BlockId
  readonly offset: number
}

/**
 * Selection range in document
 */
export interface Selection {
  readonly anchor: Position
  readonly focus: Position
  readonly isCollapsed: boolean
  readonly isBackward: boolean
}

// ============================================================================
// Transaction Types
// ============================================================================

/**
 * Operation type for transactions
 */
export type OperationType =
  | 'insert'
  | 'remove'
  | 'update'
  | 'move'
  | 'replace'

/**
 * Base operation interface
 */
export interface BaseOperation {
  readonly type: OperationType
  readonly timestamp: number
}

/**
 * Insert block operation
 */
export interface InsertOperation extends BaseOperation {
  readonly type: 'insert'
  readonly blockId: BlockId
  readonly block: SerializedBlock
  readonly parentId: BlockId | null
  readonly index: number
}

/**
 * Remove block operation
 */
export interface RemoveOperation extends BaseOperation {
  readonly type: 'remove'
  readonly blockId: BlockId
}

/**
 * Update block operation
 */
export interface UpdateOperation extends BaseOperation {
  readonly type: 'update'
  readonly blockId: BlockId
  readonly attributes: Partial<BlockAttributes>
}

/**
 * Move block operation
 */
export interface MoveOperation extends BaseOperation {
  readonly type: 'move'
  readonly blockId: BlockId
  readonly newParentId: BlockId | null
  readonly newIndex: number
}

/**
 * Union type of all operations
 */
export type Operation =
  | InsertOperation
  | RemoveOperation
  | UpdateOperation
  | MoveOperation

/**
 * Transaction containing multiple operations
 * Atomic unit of change
 */
export interface Transaction {
  readonly id: string
  readonly operations: readonly Operation[]
  readonly timestamp: number
  readonly meta?: Record<string, unknown>
}

// ============================================================================
// Command Types
// ============================================================================

/**
 * Command handler function
 * Returns true if command was executed, false otherwise
 */
export type CommandHandler = (
  editor: unknown,
  ...args: unknown[]
) => boolean | Promise<boolean>

/**
 * Conditional function for commands
 * Determines if command is available
 */
export type CommandCondition = (editor: unknown) => boolean

/**
 * Command definition
 */
export interface CommandDefinition {
  readonly name: string
  readonly handler: CommandHandler
  readonly description?: string
  readonly keybinding?: string
  readonly when?: CommandCondition
}

// ============================================================================
// Editor Configuration
// ============================================================================

/**
 * Editor configuration options
 */
export interface EditorConfig {
  /** Initial document */
  readonly document?: Document
  /** Initial editor state */
  readonly initialState?: Partial<EditorState>
  /** History configuration */
  readonly history?: {
    readonly maxSize?: number
    readonly groupingDelay?: number
    readonly collapseAdjacentTextChanges?: boolean
  }
  /** Plugins to initialize */
  readonly plugins?: readonly Plugin[]
  /** Enable debug mode */
  readonly debug?: boolean
}

// ============================================================================
// Plugin Types
// ============================================================================

/**
 * Plugin definition
 */
export interface Plugin {
  readonly name: string
  readonly version: string
  readonly commands?: readonly CommandDefinition[]
  readonly blocks?: readonly BlockConfigurationType[]
  readonly init?: (editor: unknown) => void | Promise<void>
  readonly destroy?: () => void | Promise<void>
}

/**
 * Plugin registry
 */
export interface PluginRegistry {
  register(plugin: Plugin): void
  unregister(name: string): void
  get(name: string): Plugin | undefined
  getAll(): readonly Plugin[]
}

// ============================================================================
// Event Types
// ============================================================================

/**
 * Editor state for event payloads
 */
export interface EditorState {
  readonly document: Document
  readonly selection: Selection | null
  readonly metadata: {
    readonly version: string
    readonly lastModified: number
    readonly transactionCount: number
  }
}

/**
 * State change event payload
 */
export interface StateChangeEvent {
  readonly prevState: EditorState
  readonly state: EditorState
  readonly transaction: Transaction
}

/**
 * Transaction before event payload
 */
export interface TransactionBeforeEvent {
  readonly transaction: Transaction
  readonly state: EditorState
}

/**
 * Transaction after event payload
 */
export interface TransactionAfterEvent {
  readonly transaction: Transaction
  readonly prevState: EditorState
  readonly state: EditorState
}

/**
 * Document change event payload
 */
export interface DocumentChangeEvent {
  readonly document: Document
  readonly prevDocument: Document
}

/**
 * Selection change event payload
 */
export interface SelectionChangeEvent {
  readonly selection: Selection | null
  readonly prevSelection: Selection | null
}

/**
 * Command execute event payload
 */
export interface CommandExecuteEvent {
  readonly commandName: string
  readonly args: readonly unknown[]
  readonly success: boolean
}

/**
 * Block insert event payload
 */
export interface BlockInsertEvent {
  readonly block: BlockInstance
  readonly parentId: BlockId | null
  readonly index: number
}

/**
 * Block remove event payload
 */
export interface BlockRemoveEvent {
  readonly blockId: BlockId
  readonly block: BlockInstance
}

/**
 * Block update event payload
 */
export interface BlockUpdateEvent {
  readonly blockId: BlockId
  readonly prevAttributes: BlockAttributes
  readonly attributes: BlockAttributes
}

/**
 * History undo event payload
 */
export interface HistoryUndoEvent {
  readonly transaction: Transaction
}

/**
 * History redo event payload
 */
export interface HistoryRedoEvent {
  readonly transaction: Transaction
}

/**
 * Block register event payload
 */
export interface BlockRegisterEvent {
  readonly name: string
  readonly config: unknown
}

/**
 * Block unregister event payload
 */
export interface BlockUnregisterEvent {
  readonly name: string
}

/**
 * Block category register event payload
 */
export interface BlockCategoryRegisterEvent {
  readonly category: unknown
}

/**
 * Event map for type-safe event emitter
 */
export interface EventMap {
  readonly 'state:change': StateChangeEvent
  readonly 'transaction:before': TransactionBeforeEvent
  readonly 'transaction:after': TransactionAfterEvent
  readonly 'document:change': DocumentChangeEvent
  readonly 'selection:change': SelectionChangeEvent
  readonly 'command:execute': CommandExecuteEvent
  readonly 'block:insert': BlockInsertEvent
  readonly 'block:remove': BlockRemoveEvent
  readonly 'block:update': BlockUpdateEvent
  readonly 'history:undo': HistoryUndoEvent
  readonly 'history:redo': HistoryRedoEvent
  readonly 'block:register': BlockRegisterEvent
  readonly 'block:unregister': BlockUnregisterEvent
  readonly 'block:category:register': BlockCategoryRegisterEvent
}

/**
 * Event listener function
 * Returns void, boolean, or Promise of either
 * Returning false cancels the event
 */
export type EventListener<T = unknown> = (
  event: T
) => void | boolean | Promise<void | boolean>

/**
 * Cleanup function returned by event subscriptions
 */
export type UnsubscribeFn = () => void

// ============================================================================
// Validation Types
// ============================================================================

// ValidationResult is re-exported from blocks/types.js above

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Make all properties mutable (opposite of Readonly)
 */
export type Mutable<T> = {
  -readonly [P in keyof T]: T[P]
}

/**
 * Deep partial (all nested properties optional)
 */
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P]
}
