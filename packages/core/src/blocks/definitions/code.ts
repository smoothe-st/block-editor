/**
 * Code block definition
 * Display code with syntax highlighting
 */

import type { BlockConfiguration } from '../types.js'

export interface CodeAttributes {
  content: string
  language?: string
  lineNumbers?: boolean
  highlightLines?: string
}

export const codeBlock: BlockConfiguration<CodeAttributes> = {
  name: 'core/code',
  title: 'Code',
  category: 'text',
  description: 'Display code snippets with optional syntax highlighting.',
  keywords: ['code', 'pre', 'programming'],
  icon: 'editor-code',

  attributes: {
    content: {
      type: 'string',
      source: 'text',
      selector: 'code',
      default: '',
    },
    language: {
      type: 'string',
    },
    lineNumbers: {
      type: 'boolean',
      default: false,
    },
    highlightLines: {
      type: 'string',
    },
  },

  supports: {
    anchor: true,
    className: true,
    color: {
      background: true,
      text: true,
    },
    spacing: {
      margin: true,
      padding: true,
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
          }
        },
      },
      {
        type: 'prefix',
        blocks: ['core/paragraph'],
        transform: (attributes: unknown) => {
          const content = attributes as string
          // Detect markdown code fence prefix (```)
          const match = content.match(/^```(\w*)\s*$/)
          if (match) {
            return {
              content: '',
              language: match[1] || undefined,
            }
          }
          return {
            content,
          }
        },
      },
    ],
    to: [
      {
        type: 'block',
        blocks: ['core/paragraph'],
        transform: (attributes: unknown) => {
          const attrs = attributes as CodeAttributes
          return {
            content: attrs.content,
          }
        },
      },
    ],
  },

  example: {
    attributes: {
      content: 'function hello() {\n  console.log("Hello, world!");\n}',
      language: 'javascript',
    },
  },

  save: (attributes: CodeAttributes) => {
    const languageClass = attributes.language
      ? ` language-${attributes.language}`
      : ''
    const lineNumbersClass = attributes.lineNumbers ? ' line-numbers' : ''
    const highlightData = attributes.highlightLines
      ? ` data-line="${attributes.highlightLines}"`
      : ''

    return `<pre class="wp-block-code${lineNumbersClass}"${highlightData}><code class="${languageClass}">${attributes.content}</code></pre>`
  },
}
