import type { BlockInstance, SerializedDocument, SerializedBlock } from '../types/index.js'
import { generateId } from '../utils/id.js'

/**
 * Serialize blocks to HTML with comment delimiters
 * Format: <!-- wp:type {"attributes"} -->content<!-- /wp:type -->
 */
export function serializeToHTML(blocks: BlockInstance[]): string {
  const serializeBlock = (block: BlockInstance, indent: string = ''): string => {
    const attrs = Object.keys(block.attributes).length > 0
      ? ` ${JSON.stringify(block.attributes)}`
      : ''

    const opener = `${indent}<!-- wp:${block.type}${attrs} -->\n`
    const closer = `${indent}<!-- /wp:${block.type} -->\n`

    let content = ''
    if (block.children.length > 0) {
      content = block.children
        .map(child => serializeBlock(child, indent + '  '))
        .join('')
    } else if (block.innerHTML) {
      content = `${indent}${block.innerHTML}\n`
    }

    return opener + content + closer
  }

  return blocks.map(block => serializeBlock(block)).join('\n')
}

/**
 * Parse HTML with comment delimiters back to blocks
 */
export function parseFromHTML(html: string): BlockInstance[] {
  const blocks: BlockInstance[] = []
  let pos = 0

  while (pos < html.length) {
    // Find next block opening comment
    const openMatch = html.slice(pos).match(/<!--\s+wp:([^\s}]+)\s*({[^}]+})?\s+-->/)
    if (!openMatch || openMatch.index === undefined) break

    const matchStart = pos + openMatch.index
    const type = openMatch[1]
    const attrsJson = openMatch[2]

    if (!type) {
      pos = matchStart + 1
      continue
    }

    const openEnd = matchStart + openMatch[0].length

    // Find matching closing comment for this specific block
    const closeTag = `<!-- /wp:${type} -->`
    const closePattern = new RegExp(`<!--\\s+/wp:${type.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+-->`)

    // Track depth for nested blocks of same type
    let depth = 1
    let searchPos = openEnd

    while (depth > 0 && searchPos < html.length) {
      // Look for next opening or closing of this type
      const nextOpenMatch = html.slice(searchPos).match(new RegExp(`<!--\\s+wp:${type.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s`))
      const nextCloseMatch = html.slice(searchPos).match(closePattern)

      const nextOpenPos = nextOpenMatch?.index
      const nextClosePos = nextCloseMatch?.index

      if (nextClosePos === undefined) {
        // No closing found - malformed
        break
      }

      if (nextOpenPos !== undefined && nextOpenPos < nextClosePos) {
        // Found nested block of same type
        depth++
        searchPos += nextOpenPos + 1
      } else {
        // Found closing
        depth--
        if (depth === 0 && nextCloseMatch) {
          // Found our closing tag
          const contentEnd = searchPos + nextClosePos
          const content = html.slice(openEnd, contentEnd)
          const attributes = attrsJson ? JSON.parse(attrsJson) : {}

          // Recursively parse children
          const children = content.trim() ? parseFromHTML(content) : []
          const innerHTML = children.length === 0 ? content.trim() : ''

          blocks.push({
            id: generateId(),
            type,
            attributes,
            children,
            innerHTML,
            index: blocks.length,
            parentId: null,
          })

          // Move past the closing tag
          pos = contentEnd + nextCloseMatch[0].length
          break
        }
        searchPos += nextClosePos + 1
      }
    }

    if (depth !== 0) {
      // Malformed - skip this opening
      pos = openEnd
    }
  }

  return blocks
}

/**
 * Serialize document to JSON
 */
export function serializeToJSON(blocks: BlockInstance[]): SerializedDocument {
  return {
    version: 1,
    blocks: blocks.map(serializeBlock),
    meta: {},
  }
}

function serializeBlock(block: BlockInstance): SerializedBlock {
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
