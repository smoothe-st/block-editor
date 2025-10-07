/**
 * Image block definition
 * Displays images with optional caption
 */

import type { BlockConfiguration } from '../types.js'

export interface ImageAttributes {
  src: string
  alt: string
  caption?: string
  width?: number
  height?: number
  align?: 'left' | 'center' | 'right' | 'wide' | 'full'
  linkDestination?: 'none' | 'media' | 'custom'
  href?: string
  linkTarget?: string
}

export const imageBlock: BlockConfiguration<ImageAttributes> = {
  name: 'core/image',
  title: 'Image',
  category: 'media',
  description: 'Insert an image to make a visual statement.',
  keywords: ['photo', 'picture', 'img'],
  icon: 'format-image',

  attributes: {
    src: {
      type: 'string',
      source: 'attribute',
      selector: 'img',
      attribute: 'src',
      required: true,
    },
    alt: {
      type: 'string',
      source: 'attribute',
      selector: 'img',
      attribute: 'alt',
      default: '',
    },
    caption: {
      type: 'string',
      source: 'html',
      selector: 'figcaption',
    },
    width: {
      type: 'number',
      source: 'attribute',
      selector: 'img',
      attribute: 'width',
    },
    height: {
      type: 'number',
      source: 'attribute',
      selector: 'img',
      attribute: 'height',
    },
    align: {
      type: 'string',
      enum: ['left', 'center', 'right', 'wide', 'full'] as const,
    },
    linkDestination: {
      type: 'string',
      enum: ['none', 'media', 'custom'] as const,
      default: 'none',
    },
    href: {
      type: 'string',
    },
    linkTarget: {
      type: 'string',
    },
  },

  supports: {
    align: ['left', 'center', 'right', 'wide', 'full'] as const,
    anchor: true,
    className: true,
  },

  contentMode: 'none',

  example: {
    attributes: {
      src: 'https://via.placeholder.com/800x600',
      alt: 'Example image',
      caption: 'An example image',
    },
  },

  save: (attributes: ImageAttributes) => {
    const alignClass = attributes.align
      ? ` align${attributes.align}`
      : ''
    const width = attributes.width ? ` width="${attributes.width}"` : ''
    const height = attributes.height ? ` height="${attributes.height}"` : ''

    let img = `<img src="${attributes.src}" alt="${attributes.alt}"${width}${height} />`

    // Wrap in link if needed
    if (attributes.linkDestination !== 'none' && attributes.href) {
      const target = attributes.linkTarget ? ` target="${attributes.linkTarget}"` : ''
      img = `<a href="${attributes.href}"${target}>${img}</a>`
    }

    // Wrap in figure with caption if present
    if (attributes.caption) {
      return `<figure class="wp-block-image${alignClass}">${img}<figcaption>${attributes.caption}</figcaption></figure>`
    }

    return `<div class="wp-block-image${alignClass}">${img}</div>`
  },
}
