import type {
  BlockInstance,
  BlockId,
  BlockType,
  BlockAttributes,
} from '../types/index.js'
import { generateId } from '../utils/id.js'

/**
 * Block class implementing BlockInstance
 * Immutable block representation
 */
export class Block implements BlockInstance {
  readonly id: BlockId
  readonly type: BlockType
  readonly attributes: BlockAttributes
  readonly children: BlockInstance[]
  readonly innerHTML: string
  readonly index: number
  readonly parentId: BlockId | null

  constructor(
    id: BlockId,
    type: BlockType,
    attributes: BlockAttributes = {},
    children: BlockInstance[] = [],
    innerHTML: string = '',
    index: number = 0,
    parentId: BlockId | null = null
  ) {
    this.id = id
    this.type = type
    this.attributes = attributes
    this.children = children
    this.innerHTML = innerHTML
    this.index = index
    this.parentId = parentId
  }

  /**
   * Create a new block with updated attributes
   */
  public updateAttributes(updates: Partial<BlockAttributes>): Block {
    return new Block(
      this.id,
      this.type,
      { ...this.attributes, ...updates },
      this.children,
      this.innerHTML,
      this.index,
      this.parentId
    )
  }

  /**
   * Create a new block with updated children
   */
  public updateChildren(children: BlockInstance[]): Block {
    return new Block(
      this.id,
      this.type,
      this.attributes,
      children,
      this.innerHTML,
      this.index,
      this.parentId
    )
  }

  /**
   * Create a copy of this block with a new ID
   */
  public clone(newId: BlockId): Block {
    return new Block(
      newId,
      this.type,
      { ...this.attributes },
      this.children.map((child, i) =>
        new Block(
          generateId(),
          child.type,
          child.attributes,
          child.children,
          child.innerHTML,
          i,
          newId
        )
      ),
      this.innerHTML,
      this.index,
      this.parentId
    )
  }
}
