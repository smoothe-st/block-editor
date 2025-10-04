import { describe, it, expect } from 'vitest'
import { serializeToHTML, parseFromHTML } from './serializer.js'
import { Block } from './Block.js'

describe('Serializer', () => {
  it('should serialize block to HTML', () => {
    const block = new Block(
      'test-1',
      'core/paragraph',
      { align: 'center' },
      [],
      '<p>Hello</p>'
    )

    const html = serializeToHTML([block])

    expect(html).toContain('<!-- wp:core/paragraph')
    expect(html).toContain('"align":"center"')
    expect(html).toContain('<!-- /wp:core/paragraph -->')
  })

  it('should parse HTML to blocks', () => {
    const html = `
      <!-- wp:core/paragraph {"align":"center"} -->
      <p>Hello</p>
      <!-- /wp:core/paragraph -->
    `

    const blocks = parseFromHTML(html)

    expect(blocks).toHaveLength(1)
    expect(blocks[0]?.type).toBe('core/paragraph')
    expect(blocks[0]?.attributes).toEqual({ align: 'center' })
  })

  it('should handle nested blocks', () => {
    // Test round-trip serialization
    const child = new Block('child', 'core/paragraph', {}, [], '<p>Child</p>', 0, 'parent')
    const parent = new Block('parent', 'core/group', {}, [child], '', 0, null)

    const html = serializeToHTML([parent])
    const parsed = parseFromHTML(html)

    expect(parsed).toHaveLength(1)
    expect(parsed[0]?.type).toBe('core/group')
    expect(parsed[0]?.children).toHaveLength(1)
    expect(parsed[0]?.children[0]?.type).toBe('core/paragraph')
    expect(parsed[0]?.children[0]?.innerHTML).toContain('Child')
  })

  it('should handle blocks without attributes', () => {
    const html = `
      <!-- wp:core/paragraph  -->
      <p>Simple</p>
      <!-- /wp:core/paragraph -->
    `

    const blocks = parseFromHTML(html)

    expect(blocks).toHaveLength(1)
    expect(blocks[0]?.type).toBe('core/paragraph')
    expect(blocks[0]?.attributes).toEqual({})
  })

  it('should round-trip serialize and parse', () => {
    const original = new Block(
      'test-1',
      'core/heading',
      { level: 2, align: 'left' },
      [],
      '<h2>Title</h2>'
    )

    const html = serializeToHTML([original])
    const parsed = parseFromHTML(html)

    expect(parsed).toHaveLength(1)
    expect(parsed[0]?.type).toBe('core/heading')
    expect(parsed[0]?.attributes).toEqual({ level: 2, align: 'left' })
    expect(parsed[0]?.innerHTML).toContain('Title')
  })

  it('should handle multiple root blocks', () => {
    const blocks = [
      new Block('1', 'core/paragraph', {}, [], '<p>First</p>', 0, null),
      new Block('2', 'core/paragraph', {}, [], '<p>Second</p>', 1, null),
    ]

    const html = serializeToHTML(blocks)
    const parsed = parseFromHTML(html)

    expect(parsed).toHaveLength(2)
    expect(parsed[0]?.innerHTML).toContain('First')
    expect(parsed[1]?.innerHTML).toContain('Second')
  })

  it('should preserve deeply nested structure', () => {
    const grandchild = new Block('gc', 'core/paragraph', {}, [], '<p>Deep</p>', 0, 'child')
    const child = new Block('child', 'core/group', {}, [grandchild], '', 0, 'parent')
    const parent = new Block('parent', 'core/group', {}, [child], '', 0, null)

    const html = serializeToHTML([parent])
    const parsed = parseFromHTML(html)

    expect(parsed).toHaveLength(1)
    expect(parsed[0]?.type).toBe('core/group')
    expect(parsed[0]?.children).toHaveLength(1)
    expect(parsed[0]?.children[0]?.type).toBe('core/group')
    expect(parsed[0]?.children[0]?.children).toHaveLength(1)
    expect(parsed[0]?.children[0]?.children[0]?.type).toBe('core/paragraph')
    expect(parsed[0]?.children[0]?.children[0]?.innerHTML).toContain('Deep')
  })
})
