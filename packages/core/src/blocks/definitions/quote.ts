/**
 * Quote block definition
 * Blockquotes with optional citation
 */

import type { BlockConfiguration } from '../types.js'

export interface QuoteAttributes {
  value: string
  citation?: string
  align?: 'left' | 'center' | 'right'
}

export const quoteBlock: BlockConfiguration<QuoteAttributes> = {
  name: 'core/quote',
  title: 'Quote',
  category: 'text',
  description: 'Give quoted text visual emphasis.',
  keywords: ['blockquote', 'cite', 'quotation'],
  icon: 'format-quote',

  attributes: {
    value: {
      type: 'string',
      source: 'html',
      selector: 'blockquote',
      default: '',
    },
    citation: {
      type: 'string',
      source: 'html',
      selector: 'cite',
    },
    align: {
      type: 'string',
      enum: ['left', 'center', 'right'] as const,
    },
  },

  supports: {
    align: ['left', 'center', 'right'] as const,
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
        type: 'block',
        blocks: ['core/paragraph'],
        transform: (attributes: unknown) => {
          const attrs = attributes as { content: string }
          return {
            value: attrs.content,
          }
        },
      },
      {
        type: 'prefix',
        blocks: ['core/paragraph'],
        transform: (attributes: unknown) => {
          const content = attributes as string
          // Detect markdown quote prefix (>)
          const match = content.match(/^>\s+(.*)$/)
          if (match) {
            return {
              value: match[1],
            }
          }
          return {
            value: content,
          }
        },
      },
    ],
    to: [
      {
        type: 'block',
        blocks: ['core/paragraph'],
        transform: (attributes: unknown) => {
          const attrs = attributes as QuoteAttributes
          return {
            content: attrs.value,
          }
        },
      },
    ],
  },

  example: {
    attributes: {
      value: 'This is a quote.',
      citation: 'Author Name',
    },
  },

  save: (attributes: QuoteAttributes) => {
    const alignClass = attributes.align
      ? ` has-text-align-${attributes.align}`
      : ''
    const citation = attributes.citation
      ? `<cite>${attributes.citation}</cite>`
      : ''

    return `<blockquote class="wp-block-quote${alignClass}"><p>${attributes.value}</p>${citation}</blockquote>`
  },
}
