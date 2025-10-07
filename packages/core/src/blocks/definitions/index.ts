/**
 * Built-in block definitions
 */

export { paragraphBlock } from './paragraph.js'
export { headingBlock } from './heading.js'
export { listBlock } from './list.js'
export { imageBlock } from './image.js'
export { quoteBlock } from './quote.js'
export { codeBlock } from './code.js'

export type { ParagraphAttributes } from './paragraph.js'
export type { HeadingAttributes } from './heading.js'
export type { ListAttributes } from './list.js'
export type { ImageAttributes } from './image.js'
export type { QuoteAttributes } from './quote.js'
export type { CodeAttributes } from './code.js'

/**
 * Array of all built-in blocks
 */
import { paragraphBlock } from './paragraph.js'
import { headingBlock } from './heading.js'
import { listBlock } from './list.js'
import { imageBlock } from './image.js'
import { quoteBlock } from './quote.js'
import { codeBlock } from './code.js'
import type { BlockConfiguration } from '../types.js'

export const builtInBlocks: readonly BlockConfiguration<Record<string, unknown>>[] = [
  paragraphBlock as unknown as BlockConfiguration<Record<string, unknown>>,
  headingBlock as unknown as BlockConfiguration<Record<string, unknown>>,
  listBlock as unknown as BlockConfiguration<Record<string, unknown>>,
  imageBlock as unknown as BlockConfiguration<Record<string, unknown>>,
  quoteBlock as unknown as BlockConfiguration<Record<string, unknown>>,
  codeBlock as unknown as BlockConfiguration<Record<string, unknown>>,
]
