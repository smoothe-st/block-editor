/**
 * BlockRegistry manages block type registration and validation
 * Provides schema-driven block validation using Zod
 */

import { z } from 'zod'
import type {
  BlockConfiguration,
  AttributeDefinition,
  ValidationResult,
  ValidationContext,
  BlockTransform,
  BlockCategory,
} from './types.js'
import type { Block, Document } from '../types/index.js'
import type { EventEmitter } from '../events/EventEmitter.js'

/**
 * BlockRegistry manages all registered block types
 * Handles validation, serialization, and transforms
 *
 * @example
 * ```typescript
 * const registry = new BlockRegistry(eventEmitter)
 *
 * // Register a block
 * registry.register(paragraphBlock)
 *
 * // Validate a block instance
 * const result = registry.validate(block)
 *
 * // Serialize block to HTML
 * const html = registry.serialize(block)
 * ```
 *
 * @public
 */
export class BlockRegistry {
  private blocks: Map<string, BlockConfiguration<Record<string, unknown>>>
  private schemas: Map<string, z.ZodSchema>
  private categories: Map<string, BlockCategory>
  private eventEmitter: EventEmitter

  constructor(eventEmitter: EventEmitter) {
    this.blocks = new Map()
    this.schemas = new Map()
    this.eventEmitter = eventEmitter

    // Initialize default categories
    this.categories = new Map()
    this.registerCategory({ name: 'text', title: 'Text' })
    this.registerCategory({ name: 'media', title: 'Media' })
    this.registerCategory({ name: 'design', title: 'Design' })
    this.registerCategory({ name: 'widgets', title: 'Widgets' })
    this.registerCategory({ name: 'theme', title: 'Theme' })
    this.registerCategory({ name: 'embed', title: 'Embed' })
  }

  /**
   * Register a block type
   *
   * @param config - Block configuration
   */
  public register<T extends Record<string, unknown>>(
    config: BlockConfiguration<T>
  ): void {
    if (this.blocks.has(config.name)) {
      throw new Error(`Block "${config.name}" is already registered`)
    }

    // Validate configuration
    this.validateConfiguration(config as BlockConfiguration<Record<string, unknown>>)

    // Generate Zod schema from attributes
    const schema = this.generateSchema(config.attributes)

    // Store block and schema (cast to base type for storage)
    this.blocks.set(config.name, config as BlockConfiguration<Record<string, unknown>>)
    this.schemas.set(config.name, schema)

    // Emit registration event
    this.eventEmitter.emit('block:register', {
      name: config.name,
      config,
    })
  }

  /**
   * Unregister a block type
   *
   * @param name - Block name
   * @returns True if block was unregistered
   */
  public unregister(name: string): boolean {
    const existed = this.blocks.delete(name)
    this.schemas.delete(name)

    if (existed) {
      this.eventEmitter.emit('block:unregister', { name })
    }

    return existed
  }

  /**
   * Get block configuration by name
   *
   * @param name - Block name
   * @returns Block configuration or undefined
   */
  public get(name: string): BlockConfiguration | undefined {
    return this.blocks.get(name)
  }

  /**
   * Check if block type is registered
   *
   * @param name - Block name
   * @returns True if block is registered
   */
  public has(name: string): boolean {
    return this.blocks.has(name)
  }

  /**
   * Get all registered blocks
   *
   * @returns Array of all block configurations
   */
  public getAll(): BlockConfiguration[] {
    return Array.from(this.blocks.values())
  }

  /**
   * Get blocks by category
   *
   * @param category - Category name
   * @returns Array of blocks in category
   */
  public getByCategory(category: string): BlockConfiguration[] {
    return this.getAll().filter((block) => block.category === category)
  }

  /**
   * Validate a block instance
   *
   * @param block - Block to validate
   * @param document - Document containing the block (optional)
   * @returns Validation result
   */
  public validate(
    block: Block,
    document?: Document
  ): ValidationResult {
    const config = this.blocks.get(block.type)
    if (!config) {
      return {
        valid: false,
        errors: [
          {
            code: 'unknown_block_type',
            message: `Unknown block type: ${block.type}`,
            severity: 'error',
          },
        ],
      }
    }

    const schema = this.schemas.get(block.type)!
    const result = schema.safeParse(block.attributes)

    if (!result.success) {
      return {
        valid: false,
        errors: result.error.issues.map((err: z.ZodIssue) => ({
          code: 'invalid_attribute',
          message: err.message,
          path: String(err.path.join('.')),
          severity: 'error' as const,
        })),
      }
    }

    // Run custom validation if provided
    if (config.validate && document) {
      const context: ValidationContext = {
        block,
        document,
        ancestors: this.getAncestors(block, document),
        depth: this.getDepth(block, document),
      }

      const customResult = config.validate(block.attributes, context)
      if (!customResult.valid) {
        return customResult
      }
    }

    // Validate parent/child relationships
    if (document) {
      const parentResult = this.validateParentChild(block, config, document)
      if (!parentResult.valid) {
        return parentResult
      }
    }

    return { valid: true }
  }

  /**
   * Serialize block to HTML
   *
   * @param block - Block to serialize
   * @returns HTML string
   */
  public serialize(block: Block): string {
    const config = this.blocks.get(block.type)
    if (!config) {
      throw new Error(`Cannot serialize unknown block type: ${block.type}`)
    }

    if (config.save) {
      return config.save(block.attributes, block.children)
    }

    // Default HTML comment serialization (Gutenberg format)
    const attrs = JSON.stringify(block.attributes)
    const content = block.innerHTML || ''

    if (block.children.length > 0) {
      const childrenHtml = block.children
        .map((child: Block) => this.serialize(child))
        .join('\n')
      return `<!-- wp:${block.type} ${attrs} -->\n${content}\n${childrenHtml}\n<!-- /wp:${block.type} -->`
    }

    return `<!-- wp:${block.type} ${attrs} -->\n${content}\n<!-- /wp:${block.type} -->`
  }

  /**
   * Find transforms between two block types
   *
   * @param from - Source block type
   * @param to - Target block type
   * @returns Array of applicable transforms
   */
  public findTransforms(from: string, to: string): BlockTransform[] {
    const fromBlock = this.blocks.get(from)
    const toBlock = this.blocks.get(to)

    if (!fromBlock || !toBlock) return []

    const transforms: BlockTransform[] = []

    // Check "to" transforms on source block
    if (fromBlock.transforms?.to) {
      const applicable = fromBlock.transforms.to.filter(
        (t) => t.blocks?.includes(to) ?? true
      )
      transforms.push(...applicable)
    }

    // Check "from" transforms on target block
    if (toBlock.transforms?.from) {
      const applicable = toBlock.transforms.from.filter(
        (t) => t.blocks?.includes(from) ?? true
      )
      transforms.push(...applicable)
    }

    // Sort by priority
    return transforms.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
  }

  /**
   * Apply a transform to a block
   *
   * @param block - Block to transform
   * @param transform - Transform to apply
   * @returns Transformed block(s)
   */
  public applyTransform(
    block: Block,
    transform: BlockTransform
  ): Block | Block[] {
    if (transform.isMatch && !transform.isMatch(block.attributes)) {
      throw new Error('Transform does not match block')
    }

    const result = transform.transform(block.attributes, block.children)

    // Ensure result is valid block(s)
    const blocks = Array.isArray(result) ? result : [result]
    blocks.forEach((b) => {
      const validation = this.validate(b as Block)
      if (!validation.valid) {
        throw new Error(
          `Transform produced invalid block: ${validation.errors?.[0]?.message}`
        )
      }
    })

    return result as Block | Block[]
  }

  /**
   * Register a block category
   *
   * @param category - Category definition
   */
  public registerCategory(category: BlockCategory): void {
    this.categories.set(category.name, category)
    this.eventEmitter.emit('block:category:register', { category })
  }

  /**
   * Get all categories
   *
   * @returns Array of category names
   */
  public getCategories(): string[] {
    return Array.from(this.categories.keys())
  }

  /**
   * Get category definition
   *
   * @param name - Category name
   * @returns Category definition
   */
  public getCategory(name: string): BlockCategory | undefined {
    return this.categories.get(name)
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  /**
   * Generate Zod schema from attribute definitions
   */
  private generateSchema(
    attributes: Record<string, AttributeDefinition>
  ): z.ZodSchema {
    const shape: Record<string, z.ZodTypeAny> = {}

    for (const [key, attr] of Object.entries(attributes)) {
      let fieldSchema: z.ZodTypeAny

      switch (attr.type) {
        case 'string':
          fieldSchema = z.string()
          if (attr.enum) {
            fieldSchema = z.enum(attr.enum as [string, ...string[]])
          }
          break
        case 'number':
          fieldSchema = z.number()
          break
        case 'boolean':
          fieldSchema = z.boolean()
          break
        case 'object':
          fieldSchema = z.record(z.string(), z.unknown())
          break
        case 'array':
          fieldSchema = z.array(z.unknown())
          break
        default:
          fieldSchema = z.unknown()
      }

      if (attr.default !== undefined) {
        fieldSchema = fieldSchema.default(attr.default)
      }

      if (!attr.required) {
        fieldSchema = fieldSchema.optional()
      }

      shape[key] = fieldSchema
    }

    return z.object(shape)
  }

  /**
   * Validate block configuration
   */
  private validateConfiguration(config: BlockConfiguration): void {
    if (
      !config.name ||
      !/^[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*$/.test(config.name)
    ) {
      throw new Error(
        `Invalid block name "${config.name}". Must be "namespace/block-name" format`
      )
    }

    if (!config.title) {
      throw new Error('Block must have a title')
    }

    if (!this.categories.has(config.category)) {
      throw new Error(`Invalid category "${config.category}"`)
    }

    // Validate attribute definitions
    for (const [key, attr] of Object.entries(config.attributes)) {
      if (
        !['string', 'number', 'boolean', 'object', 'array'].includes(attr.type)
      ) {
        throw new Error(`Invalid attribute type "${attr.type}" for "${key}"`)
      }
    }
  }

  /**
   * Validate parent-child relationships
   */
  private validateParentChild(
    block: Block,
    config: BlockConfiguration,
    document: Document
  ): ValidationResult {
    // Check if block has valid parent
    if (config.parent !== undefined) {
      const parent = this.getParent(block, document)
      if (config.parent === null && parent !== null) {
        return {
          valid: false,
          errors: [
            {
              code: 'invalid_parent',
              message: `Block "${block.type}" cannot have a parent`,
              severity: 'error',
            },
          ],
        }
      }

      if (
        config.parent !== null &&
        parent &&
        !config.parent.includes(parent.type)
      ) {
        return {
          valid: false,
          errors: [
            {
              code: 'invalid_parent',
              message: `Block "${block.type}" cannot be child of "${parent.type}"`,
              severity: 'error',
            },
          ],
        }
      }
    }

    // Check if children are allowed
    if (config.allowedBlocks && block.children.length > 0) {
      for (const child of block.children) {
        if (!config.allowedBlocks.includes(child.type)) {
          return {
            valid: false,
            errors: [
              {
                code: 'invalid_child',
                message: `Block "${child.type}" is not allowed as child of "${block.type}"`,
                severity: 'error',
              },
            ],
          }
        }
      }
    }

    return { valid: true }
  }

  /**
   * Get block's parent
   */
  private getParent(block: Block, document: Document): Block | null {
    if (block.parentId === null) return null

    const findBlock = (blocks: Block[]): Block | null => {
      for (const b of blocks) {
        if (b.id === block.parentId) return b
        const found = findBlock(b.children)
        if (found) return found
      }
      return null
    }

    return findBlock(document.blocks)
  }

  /**
   * Get block's ancestors
   */
  private getAncestors(block: Block, document: Document): Block[] {
    const ancestors: Block[] = []
    let current = block

    while (current.parentId !== null) {
      const parent = this.getParent(current, document)
      if (!parent) break
      ancestors.unshift(parent)
      current = parent
    }

    return ancestors
  }

  /**
   * Get block depth
   */
  private getDepth(block: Block, document: Document): number {
    return this.getAncestors(block, document).length
  }
}
