import { describe, it, expect } from 'vitest'
import { DocumentModel } from './Document.js'
import { Block } from './Block.js'

describe('DocumentModel', () => {
  it('should create empty document', () => {
    const doc = DocumentModel.create()

    expect(doc.id).toBeDefined()
    expect(doc.blocks).toEqual([])
    expect(doc.version).toBe(1)
  })

  it('should serialize and deserialize', () => {
    const block = new Block(
      'test-1',
      'core/paragraph',
      { text: 'Hello world' },
      [],
      '<p>Hello world</p>'
    )

    const doc = new DocumentModel('doc-1', [block])
    const json = doc.toJSON()
    const restored = DocumentModel.fromJSON(json)

    expect(restored.blocks).toHaveLength(1)
    expect(restored.blocks[0]?.type).toBe('core/paragraph')
    expect(restored.blocks[0]?.attributes).toEqual({ text: 'Hello world' })
  })

  it('should find blocks by type', () => {
    const blocks = [
      new Block('1', 'core/paragraph', {}, [], '', 0, null),
      new Block('2', 'core/heading', {}, [], '', 1, null),
      new Block('3', 'core/paragraph', {}, [], '', 2, null),
    ]

    const doc = new DocumentModel('doc-1', blocks)
    const paragraphs = doc.getBlocksByType('core/paragraph')

    expect(paragraphs).toHaveLength(2)
  })

  it('should get block ancestors', () => {
    const child = new Block('child', 'core/paragraph', {}, [], '', 0, 'parent')
    const parent = new Block('parent', 'core/group', {}, [child], '', 0, null)

    const doc = new DocumentModel('doc-1', [parent])
    const ancestors = doc.getAncestors('child')

    expect(ancestors).toHaveLength(1)
    expect(ancestors[0]?.id).toBe('parent')
  })

  it('should get block by id', () => {
    const block = new Block('test-1', 'core/paragraph', {}, [], '', 0, null)
    const doc = new DocumentModel('doc-1', [block])

    const found = doc.getBlock('test-1')

    expect(found).toBeDefined()
    expect(found?.id).toBe('test-1')
  })

  it('should get all blocks in tree', () => {
    const child1 = new Block('child1', 'core/paragraph', {}, [], '', 0, 'parent')
    const child2 = new Block('child2', 'core/paragraph', {}, [], '', 1, 'parent')
    const parent = new Block('parent', 'core/group', {}, [child1, child2], '', 0, null)

    const doc = new DocumentModel('doc-1', [parent])
    const all = doc.getAllBlocks()

    expect(all).toHaveLength(3)
  })

  it('should find block with predicate', () => {
    const blocks = [
      new Block('1', 'core/paragraph', { align: 'left' }, [], '', 0, null),
      new Block('2', 'core/paragraph', { align: 'center' }, [], '', 1, null),
    ]

    const doc = new DocumentModel('doc-1', blocks)
    const found = doc.findBlock(b => b.attributes.align === 'center')

    expect(found).toBeDefined()
    expect(found?.id).toBe('2')
  })

  it('should get siblings', () => {
    const child1 = new Block('child1', 'core/paragraph', {}, [], '', 0, 'parent')
    const child2 = new Block('child2', 'core/paragraph', {}, [], '', 1, 'parent')
    const child3 = new Block('child3', 'core/paragraph', {}, [], '', 2, 'parent')
    const parent = new Block('parent', 'core/group', {}, [child1, child2, child3], '', 0, null)

    const doc = new DocumentModel('doc-1', [parent])
    const siblings = doc.getSiblings('child2')

    expect(siblings).toHaveLength(2)
    expect(siblings.some(s => s.id === 'child1')).toBe(true)
    expect(siblings.some(s => s.id === 'child3')).toBe(true)
  })

  it('should calculate block depth', () => {
    const grandchild = new Block('grandchild', 'core/paragraph', {}, [], '', 0, 'child')
    const child = new Block('child', 'core/group', {}, [grandchild], '', 0, 'parent')
    const parent = new Block('parent', 'core/group', {}, [child], '', 0, null)

    const doc = new DocumentModel('doc-1', [parent])

    expect(doc.getDepth('parent')).toBe(0)
    expect(doc.getDepth('child')).toBe(1)
    expect(doc.getDepth('grandchild')).toBe(2)
  })

  it('should check if block is ancestor', () => {
    const grandchild = new Block('grandchild', 'core/paragraph', {}, [], '', 0, 'child')
    const child = new Block('child', 'core/group', {}, [grandchild], '', 0, 'parent')
    const parent = new Block('parent', 'core/group', {}, [child], '', 0, null)

    const doc = new DocumentModel('doc-1', [parent])

    expect(doc.isAncestor('parent', 'grandchild')).toBe(true)
    expect(doc.isAncestor('child', 'grandchild')).toBe(true)
    expect(doc.isAncestor('grandchild', 'parent')).toBe(false)
  })
})
