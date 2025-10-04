import type {
  Document,
  BlockInstance,
  BlockId,
  BlockType,
  DocumentMeta,
  SerializedDocument,
  SerializedBlock,
} from '../types/index.js'
import { Block } from './Block.js'
import { generateId } from '../utils/id.js'

/**
 * Document class representing the editor content
 * Manages block tree structure and operations
 */
export class DocumentModel implements Document {
  readonly id: string
  readonly blocks: BlockInstance[]
  readonly meta: DocumentMeta
  readonly version: number
  readonly createdAt: number
  readonly updatedAt: number

  private blockMap: Map<BlockId, BlockInstance>

  constructor(
    id?: string,
    blocks: BlockInstance[] = [],
    meta: DocumentMeta = {},
    version: number = 1
  ) {
    const now = Date.now()
    this.id = id ?? generateId()
    this.blocks = blocks
    this.meta = meta
    this.version = version
    this.createdAt = now
    this.updatedAt = now
    this.blockMap = new Map()

    // Build block map for fast lookup
    this.rebuildBlockMap()
  }

  /**
   * Create a new empty document
   */
  public static create(meta?: DocumentMeta): DocumentModel {
    return new DocumentModel(undefined, [], meta)
  }

  /**
   * Get block by ID
   */
  public getBlock(id: BlockId): BlockInstance | undefined {
    return this.blockMap.get(id)
  }

  /**
   * Get all blocks (flat array via depth-first traversal)
   */
  public getAllBlocks(): BlockInstance[] {
    const blocks: BlockInstance[] = []
    const traverse = (block: BlockInstance): void => {
      blocks.push(block)
      block.children.forEach(traverse)
    }
    this.blocks.forEach(traverse)
    return blocks
  }

  /**
   * Find blocks matching predicate
   */
  public findBlocks(
    predicate: (block: BlockInstance) => boolean
  ): BlockInstance[] {
    return this.getAllBlocks().filter(predicate)
  }

  /**
   * Find first block matching predicate
   */
  public findBlock(
    predicate: (block: BlockInstance) => boolean
  ): BlockInstance | undefined {
    const all = this.getAllBlocks()
    return all.find(predicate)
  }

  /**
   * Get blocks by type
   */
  public getBlocksByType(type: BlockType): BlockInstance[] {
    return this.findBlocks(block => block.type === type)
  }

  /**
   * Get parent block of a block
   */
  public getParent(blockId: BlockId): BlockInstance | undefined {
    const block = this.getBlock(blockId)
    if (!block || !block.parentId) return undefined
    return this.getBlock(block.parentId)
  }

  /**
   * Get siblings of a block
   */
  public getSiblings(blockId: BlockId): BlockInstance[] {
    const block = this.getBlock(blockId)
    if (!block) return []

    if (block.parentId === null) {
      return this.blocks.filter(b => b.id !== blockId)
    }

    const parent = this.getParent(blockId)
    if (!parent) return []

    return parent.children.filter(b => b.id !== blockId)
  }

  /**
   * Get ancestors of a block (path to root)
   */
  public getAncestors(blockId: BlockId): BlockInstance[] {
    const ancestors: BlockInstance[] = []
    let current = this.getBlock(blockId)

    while (current && current.parentId) {
      const parent = this.getParent(current.id)
      if (!parent) break
      ancestors.unshift(parent)
      current = parent
    }

    return ancestors
  }

  /**
   * Get depth of a block in the tree
   */
  public getDepth(blockId: BlockId): number {
    return this.getAncestors(blockId).length
  }

  /**
   * Check if a block is ancestor of another
   */
  public isAncestor(ancestorId: BlockId, descendantId: BlockId): boolean {
    const ancestors = this.getAncestors(descendantId)
    return ancestors.some(a => a.id === ancestorId)
  }

  /**
   * Rebuild internal block map (call after modifications)
   */
  private rebuildBlockMap(): void {
    this.blockMap.clear()
    const traverse = (block: BlockInstance): void => {
      this.blockMap.set(block.id, block)
      block.children.forEach(traverse)
    }
    this.blocks.forEach(traverse)
  }

  /**
   * Serialize document to JSON
   */
  public toJSON(): SerializedDocument {
    const serializeBlock = (block: BlockInstance): SerializedBlock => {
      const serialized: SerializedBlock = {
        id: block.id,
        type: block.type,
        attributes: block.attributes,
        innerHTML: block.innerHTML,
      }

      if (block.children.length > 0) {
        return { ...serialized, children: block.children.map(serializeBlock) }
      }

      return serialized
    }

    return {
      version: this.version,
      blocks: this.blocks.map(serializeBlock),
      meta: this.meta,
    }
  }

  /**
   * Deserialize document from JSON
   */
  public static fromJSON(data: SerializedDocument): DocumentModel {
    const deserializeBlock = (
      serialized: SerializedBlock,
      parentId: BlockId | null,
      index: number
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
        index,
        parentId
      )
    }

    const blocks = data.blocks.map((block, i) =>
      deserializeBlock(block, null, i)
    )

    return new DocumentModel(undefined, blocks, data.meta, data.version)
  }
}
