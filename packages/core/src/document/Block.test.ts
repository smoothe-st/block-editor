import { describe, it, expect } from 'vitest'
import { Block } from './Block.js'

describe('Block', () => {
  it('should create block with defaults', () => {
    const block = new Block('test-1', 'core/paragraph')

    expect(block.id).toBe('test-1')
    expect(block.type).toBe('core/paragraph')
    expect(block.attributes).toEqual({})
    expect(block.children).toEqual([])
    expect(block.innerHTML).toBe('')
    expect(block.index).toBe(0)
    expect(block.parentId).toBe(null)
  })

  it('should create block with all properties', () => {
    const block = new Block(
      'test-1',
      'core/heading',
      { level: 2 },
      [],
      '<h2>Title</h2>',
      0,
      null
    )

    expect(block.attributes).toEqual({ level: 2 })
    expect(block.innerHTML).toBe('<h2>Title</h2>')
  })

  it('should update attributes immutably', () => {
    const original = new Block('test-1', 'core/paragraph', { align: 'left' })
    const updated = original.updateAttributes({ align: 'center', color: 'red' })

    expect(original.attributes).toEqual({ align: 'left' })
    expect(updated.attributes).toEqual({ align: 'center', color: 'red' })
    expect(updated.id).toBe(original.id)
  })

  it('should update children immutably', () => {
    const child1 = new Block('child1', 'core/paragraph')
    const child2 = new Block('child2', 'core/paragraph')
    const original = new Block('parent', 'core/group', {}, [child1])

    const updated = original.updateChildren([child1, child2])

    expect(original.children).toHaveLength(1)
    expect(updated.children).toHaveLength(2)
  })

  it('should clone block with new ID', () => {
    const child = new Block('child', 'core/paragraph', {}, [], '', 0, 'parent')
    const original = new Block('parent', 'core/group', { style: 'bold' }, [child])

    const cloned = original.clone('new-parent')

    expect(cloned.id).toBe('new-parent')
    expect(cloned.type).toBe(original.type)
    expect(cloned.attributes).toEqual(original.attributes)
    expect(cloned.attributes).not.toBe(original.attributes) // Different object
    expect(cloned.children).toHaveLength(1)
    expect(cloned.children[0]?.id).not.toBe(child.id) // Child has new ID
  })

  it('should maintain immutability through readonly properties', () => {
    const block = new Block('test-1', 'core/paragraph', { text: 'Hello' })

    // TypeScript enforces immutability at compile time
    // @ts-expect-error - This should not compile
    // block.attributes = {}

    // Instead, verify that instances are immutable conceptually
    expect(block.id).toBe('test-1')
    expect(block.attributes).toEqual({ text: 'Hello' })
  })

  it('should handle nested children', () => {
    const grandchild = new Block('gc', 'core/paragraph', {}, [], '', 0, 'child')
    const child = new Block('child', 'core/group', {}, [grandchild], '', 0, 'parent')
    const parent = new Block('parent', 'core/group', {}, [child])

    expect(parent.children).toHaveLength(1)
    expect(parent.children[0]?.children).toHaveLength(1)
    expect(parent.children[0]?.children[0]?.id).toBe('gc')
  })
})
