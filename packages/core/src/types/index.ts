/**
 * Core type definitions for the block editor
 * Based on Gutenberg patterns but framework-agnostic
 */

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
 * Block attribute schema definition
 * Defines validation and source for block attributes
 */
export interface BlockAttributeSchema<T = unknown> {
  /** Attribute data type */
  readonly type: 'string' | 'boolean' | 'number' | 'integer' | 'array' | 'object' | 'null'

  /** Default value */
  readonly default?: T

  /** Source for parsing (html, attribute, text, query, meta) */
  readonly source?: 'attribute' | 'text' | 'html' | 'query' | 'meta'

  /** CSS selector for source */
  readonly selector?: string

  /** HTML attribute name for source */
  readonly attribute?: string

  /** Query schema for nested attributes */
  readonly query?: Record<string, BlockAttributeSchema>

  /** Valid enum values */
  readonly enum?: readonly T[]

  /** Required field */
  readonly required?: boolean
}

/**
 * Block configuration for registration
 * Defines how a block behaves and renders
 */
export interface BlockConfiguration<T extends BlockAttributes = BlockAttributes> {
  /** Block type identifier */
  readonly type: BlockType

  /** Display title */
  readonly title: string

  /** Category for grouping */
  readonly category: string

  /** Description */
  readonly description?: string

  /** Keywords for search */
  readonly keywords?: readonly string[]

  /** Icon (string or component) */
  readonly icon?: string | unknown

  /** Attribute schema */
  readonly attributes?: Record<keyof T, BlockAttributeSchema>

  /** Parent block types (restrict where this can be used) */
  readonly parent?: readonly BlockType[]

  /** Supports configuration */
  readonly supports?: BlockSupports

  /** Example usage */
  readonly example?: BlockExample<T>
}

/**
 * Block supports - features that can be enabled/disabled
 */
export interface BlockSupports {
  readonly align?: boolean | readonly string[]
  readonly anchor?: boolean
  readonly className?: boolean
  readonly html?: boolean
  readonly inserter?: boolean
  readonly multiple?: boolean
  readonly reusable?: boolean
}

/**
 * Example configuration for block preview
 */
export interface BlockExample<T extends BlockAttributes = BlockAttributes> {
  readonly attributes?: Partial<T>
  readonly innerBlocks?: BlockExample[]
}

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
 * Command context passed to command handlers
 */
export interface CommandContext {
  readonly document: Document
  readonly selection: Selection | null
}

/**
 * Command handler function
 */
export type CommandHandler = (context: CommandContext, ...args: unknown[]) => Transaction | null

/**
 * Command definition
 */
export interface Command {
  readonly name: string
  readonly label?: string
  readonly description?: string
  readonly handler: CommandHandler
  readonly shortcut?: string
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
  readonly commands?: readonly Command[]
  readonly blocks?: readonly BlockConfiguration[]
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
 * Event types emitted by the editor
 */
export type EditorEventType =
  | 'document:init'
  | 'document:change'
  | 'document:serialize'
  | 'selection:change'
  | 'transaction:apply'
  | 'block:insert'
  | 'block:remove'
  | 'block:update'

/**
 * Event payload
 */
export interface EditorEvent<T = unknown> {
  readonly type: EditorEventType
  readonly timestamp: number
  readonly data: T
}

/**
 * Event listener function
 */
export type EventListener<T = unknown> = (event: EditorEvent<T>) => void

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
