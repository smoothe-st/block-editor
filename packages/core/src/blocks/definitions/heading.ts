/**
 * Heading block definition
 * Headers from H1 to H6
 */

import type { BlockConfiguration, BlockVariation } from '../types.js'

export interface HeadingAttributes {
  content: string
  level: 1 | 2 | 3 | 4 | 5 | 6
  align?: 'left' | 'center' | 'right'
  anchor?: string
}

export const headingBlock: BlockConfiguration<HeadingAttributes> = {
  name: 'core/heading',
  title: 'Heading',
  category: 'text',
  description: 'Introduce new sections and organize content.',
  keywords: ['title', 'subtitle', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
  icon: 'heading',

  attributes: {
    content: {
      type: 'string',
      source: 'html',
      selector: 'h1,h2,h3,h4,h5,h6',
      default: '',
    },
    level: {
      type: 'number',
      enum: [1, 2, 3, 4, 5, 6] as const,
      default: 2,
    },
    align: {
      type: 'string',
      enum: ['left', 'center', 'right'] as const,
    },
    anchor: {
      type: 'string',
      source: 'attribute',
      attribute: 'id',
      selector: 'h1,h2,h3,h4,h5,h6',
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

  contentMode: 'plain-text',

  transforms: {
    from: [
      {
        type: 'block',
        blocks: ['core/paragraph'],
        transform: (attributes: unknown) => {
          const attrs = attributes as { content: string }
          return {
            content: attrs.content,
            level: 2,
          }
        },
      },
      {
        type: 'prefix',
        blocks: ['core/paragraph'],
        transform: (attributes: unknown) => {
          const content = attributes as string
          // Detect markdown heading prefix (# through ######)
          const match = content.match(/^(#{1,6})\s+(.*)$/)
          if (match && match[1] && match[2] !== undefined) {
            return {
              content: match[2],
              level: match[1].length as 1 | 2 | 3 | 4 | 5 | 6,
            }
          }
          return {
            content,
            level: 2,
          }
        },
      },
    ],
    to: [
      {
        type: 'block',
        blocks: ['core/paragraph'],
        transform: (attributes: unknown) => {
          const attrs = attributes as HeadingAttributes
          return {
            content: attrs.content,
          }
        },
      },
    ],
  },

  variations: [
    { name: 'h1', title: 'H1', attributes: { level: 1 } },
    { name: 'h2', title: 'H2', attributes: { level: 2 }, isDefault: true },
    { name: 'h3', title: 'H3', attributes: { level: 3 } },
    { name: 'h4', title: 'H4', attributes: { level: 4 } },
    { name: 'h5', title: 'H5', attributes: { level: 5 } },
    { name: 'h6', title: 'H6', attributes: { level: 6 } },
  ] as Array<BlockVariation<HeadingAttributes>>,

  example: {
    attributes: {
      content: 'This is a Heading',
      level: 2,
    },
  },

  save: (attributes: HeadingAttributes) => {
    const Tag = `h${attributes.level}`
    const className = attributes.align
      ? ` class="has-text-align-${attributes.align}"`
      : ''
    const id = attributes.anchor ? ` id="${attributes.anchor}"` : ''

    return `<${Tag}${id}${className}>${attributes.content}</${Tag}>`
  },
}
