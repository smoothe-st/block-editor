/**
 * List block definition
 * Ordered and unordered lists
 */

import type { BlockConfiguration } from '../types.js'

export interface ListAttributes {
  ordered: boolean
  values: string
  start?: number
  reversed?: boolean
}

export const listBlock: BlockConfiguration<ListAttributes> = {
  name: 'core/list',
  title: 'List',
  category: 'text',
  description: 'Create a bulleted or numbered list.',
  keywords: ['bullet', 'numbered', 'list', 'ul', 'ol'],
  icon: 'editor-ul',

  attributes: {
    ordered: {
      type: 'boolean',
      default: false,
    },
    values: {
      type: 'string',
      source: 'html',
      selector: 'ol,ul',
      default: '',
    },
    start: {
      type: 'number',
      source: 'attribute',
      selector: 'ol',
      attribute: 'start',
    },
    reversed: {
      type: 'boolean',
      source: 'attribute',
      selector: 'ol',
      attribute: 'reversed',
    },
  },

  supports: {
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

  contentMode: 'html',

  transforms: {
    from: [
      {
        type: 'block',
        blocks: ['core/paragraph'],
        transform: (attributes: unknown) => {
          const attrs = attributes as { content: string }
          return {
            ordered: false,
            values: `<li>${attrs.content}</li>`,
          }
        },
      },
      {
        type: 'prefix',
        blocks: ['core/paragraph'],
        transform: (attributes: unknown) => {
          const content = attributes as string
          // Detect markdown list prefix (-, *, or 1.)
          const unorderedMatch = content.match(/^[-*]\s+(.*)$/)
          if (unorderedMatch) {
            return {
              ordered: false,
              values: `<li>${unorderedMatch[1]}</li>`,
            }
          }

          const orderedMatch = content.match(/^\d+\.\s+(.*)$/)
          if (orderedMatch) {
            return {
              ordered: true,
              values: `<li>${orderedMatch[1]}</li>`,
            }
          }

          return {
            ordered: false,
            values: `<li>${content}</li>`,
          }
        },
      },
    ],
    to: [
      {
        type: 'block',
        blocks: ['core/paragraph'],
        transform: (attributes: unknown) => {
          const attrs = attributes as ListAttributes
          // Extract first list item
          const match = attrs.values.match(/<li>(.*?)<\/li>/)
          return {
            content: match ? match[1] : '',
          }
        },
      },
    ],
  },

  variations: [
    {
      name: 'unordered',
      title: 'Unordered List',
      attributes: { ordered: false },
      isDefault: true,
    },
    {
      name: 'ordered',
      title: 'Ordered List',
      attributes: { ordered: true },
    },
  ],

  example: {
    attributes: {
      ordered: false,
      values: '<li>First item</li><li>Second item</li><li>Third item</li>',
    },
  },

  save: (attributes: ListAttributes) => {
    if (attributes.ordered) {
      const start = attributes.start ? ` start="${attributes.start}"` : ''
      const reversed = attributes.reversed ? ' reversed' : ''
      return `<ol class="wp-block-list"${start}${reversed}>${attributes.values}</ol>`
    } else {
      return `<ul class="wp-block-list">${attributes.values}</ul>`
    }
  },
}
