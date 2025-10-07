/**
 * Block system types and interfaces
 * Defines block configurations, validation, and transforms
 */

import type { Block, Document } from '../types/index.js'
import type { z } from 'zod'

/**
 * Source of block attribute data
 * Matches Gutenberg's attribute source patterns
 */
export type AttributeSource =
  | 'attribute' // From HTML attribute
  | 'text' // From element text content
  | 'html' // From element innerHTML
  | 'query' // From CSS selector query
  | 'meta' // From document metadata
  | 'json' // From JSON in block delimiter

/**
 * Block attribute definition
 * Defines type, source, and validation for a block attribute
 */
export interface AttributeDefinition {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array'
  source?: AttributeSource
  selector?: string // CSS selector for html/text sources
  attribute?: string // HTML attribute name
  default?: unknown
  required?: boolean
  enum?: readonly unknown[]
  meta?: {
    deprecated?: boolean
    experimental?: boolean
  }
}

/**
 * Block support features
 * Declares which editor features this block supports
 */
export interface BlockSupports {
  align?: boolean | readonly ('left' | 'center' | 'right' | 'wide' | 'full')[]
  anchor?: boolean
  className?: boolean
  color?: {
    background?: boolean
    gradient?: boolean
    text?: boolean
  }
  spacing?: {
    margin?: boolean | readonly ('top' | 'right' | 'bottom' | 'left')[]
    padding?: boolean | readonly ('top' | 'right' | 'bottom' | 'left')[]
  }
  typography?: {
    fontSize?: boolean
    lineHeight?: boolean
  }
  html?: boolean
  inserter?: boolean
  multiple?: boolean
  reusable?: boolean
}

/**
 * Block transform definition
 * Defines how blocks can be converted to/from other block types
 */
export interface BlockTransform<From = unknown, To = unknown> {
  type: 'block' | 'enter' | 'files' | 'prefix' | 'raw' | 'shortcode'
  blocks?: string[]
  transform: (attributes: unknown, innerBlocks?: Block[]) => unknown
  isMatch?: (attributes: unknown) => boolean
  priority?: number
}

/**
 * Block variation definition
 * Defines preset configurations for a block type
 */
export interface BlockVariation<TAttributes = Record<string, unknown>> {
  name: string
  title: string
  description?: string
  attributes?: Partial<TAttributes>
  innerBlocks?: Array<[string, Record<string, unknown>?]>
  isDefault?: boolean
}

/**
 * Validation context for block validation
 */
export interface ValidationContext {
  block: Block
  document: Document
  ancestors: Block[]
  depth: number
}

/**
 * Validation error
 */
export interface ValidationError {
  code: string
  message: string
  path?: string
  severity: 'error'
}

/**
 * Validation warning
 */
export interface ValidationWarning {
  code: string
  message: string
  path?: string
  severity: 'warning'
}

/**
 * Validation fix suggestion
 */
export interface ValidationFix {
  description: string
  apply: () => Record<string, unknown>
}

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean
  errors?: ValidationError[] | undefined
  warnings?: ValidationWarning[] | undefined
  fixes?: ValidationFix[] | undefined
}

/**
 * Block configuration
 * Defines a block type with all its metadata and behavior
 *
 * @example
 * ```typescript
 * const paragraphBlock: BlockConfiguration<{
 *   content: string
 *   align?: 'left' | 'center' | 'right'
 * }> = {
 *   name: 'core/paragraph',
 *   title: 'Paragraph',
 *   category: 'text',
 *   attributes: {
 *     content: {
 *       type: 'string',
 *       source: 'html',
 *       selector: 'p',
 *       default: ''
 *     },
 *     align: {
 *       type: 'string',
 *       enum: ['left', 'center', 'right'],
 *       default: 'left'
 *     }
 *   }
 * }
 * ```
 *
 * @public
 */
export interface BlockConfiguration<TAttributes = Record<string, unknown>> {
  // Identity
  name: string
  title: string
  category: 'text' | 'media' | 'design' | 'widgets' | 'theme' | 'embed'
  description?: string
  keywords?: string[]
  icon?: string | { src: string; background?: string; foreground?: string }

  // Schema
  attributes: Record<keyof TAttributes, AttributeDefinition>
  supports?: BlockSupports

  // Behavior
  parent?: string[] | null // null = cannot be inserted into any parent
  allowedBlocks?: string[] // Allowed children

  // Content Model
  contentMode?: 'rich-text' | 'plain-text' | 'blocks' | 'html' | 'none'
  usesContext?: string[] // Context consumed from ancestors
  providesContext?: Record<string, string> // Context provided to descendants

  // Transforms
  transforms?: {
    from?: BlockTransform[]
    to?: BlockTransform[]
  }

  // Variations
  variations?: Array<BlockVariation<TAttributes>>

  // Validation
  validate?: (
    attributes: TAttributes,
    context: ValidationContext
  ) => ValidationResult

  // Serialization
  save?: (attributes: TAttributes, innerBlocks: Block[]) => string
  deprecated?: Array<{
    attributes: Record<string, AttributeDefinition>
    save: (attributes: unknown) => string
    migrate?: (attributes: unknown) => TAttributes
  }>

  // Editor behavior
  edit?: {
    inspector?: boolean
    toolbar?: boolean
  }

  example?: {
    attributes?: Partial<TAttributes>
    innerBlocks?: Block[]
  }
}

/**
 * Block category definition
 */
export interface BlockCategory {
  name: string
  title?: string
  icon?: string
}

/**
 * Type helper to extract attributes type from BlockConfiguration
 */
export type BlockAttributes<T extends BlockConfiguration> = T extends BlockConfiguration<infer A>
  ? A
  : never
