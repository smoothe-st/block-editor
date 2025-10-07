/**
 * Paragraph block definition
 * The fundamental text block
 */

import type { BlockConfiguration } from '../types.js'

export interface ParagraphAttributes {
  content: string
  align?: 'left' | 'center' | 'right' | 'justify'
  dropCap?: boolean
  placeholder?: string
}

export const paragraphBlock: BlockConfiguration<ParagraphAttributes> = {
  name: 'core/paragraph',
  title: 'Paragraph',
  category: 'text',
  description: 'Start with the basic building block of all narrative.',
  keywords: ['text', 'paragraph'],
  icon: 'editor-paragraph',

  attributes: {
    content: {
      type: 'string',
      source: 'html',
      selector: 'p',
      default: '',
    },
    align: {
      type: 'string',
      enum: ['left', 'center', 'right', 'justify'] as const,
      default: 'left',
    },
    dropCap: {
      type: 'boolean',
      default: false,
    },
    placeholder: {
      type: 'string',
      default: 'Start writing...',
    },
  },

  supports: {
    align: true,
    anchor: true,
    className: true,
    color: {
      background: true,
      gradient: true,
      text: true,
    },
    spacing: {
      margin: true,
      padding: true,
    },
    typography: {
      fontSize: true,
      lineHeight: true,
    },
  },

  contentMode: 'rich-text',

  transforms: {
    from: [
      {
        type: 'enter',
        blocks: ['core/heading'],
        transform: (attributes: unknown) => ({
          content: (attributes as { content: string }).content,
        }),
      },
    ],
    to: [
      {
        type: 'block',
        blocks: ['core/heading'],
        transform: (attributes: unknown) => ({
          level: 2,
          content: (attributes as ParagraphAttributes).content,
        }),
      },
    ],
  },

  example: {
    attributes: {
      content: 'This is a paragraph block. You can write your content here.',
    },
  },

  save: (attributes: ParagraphAttributes) => {
    const alignClass =
      attributes.align !== 'left' ? ` has-text-align-${attributes.align}` : ''
    const dropCapClass = attributes.dropCap ? ' has-drop-cap' : ''
    return `<p class="wp-block-paragraph${alignClass}${dropCapClass}">${attributes.content}</p>`
  },
}
