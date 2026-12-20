import { describe, expect, it } from 'vitest'

import type { LexicalNodeLike } from '../../sync/types.js'
import { readMpcmsId } from '../nodeId.js'
import { restoreNodeIds } from '../restoreNodeIds.js'

const paragraph = (text: string, mpcmsId?: string): LexicalNodeLike => ({
  type: 'paragraph',
  ...(mpcmsId ? { $: { mpcmsId } } : {}),
  children: [{ type: 'text', text }],
})

describe('restoreNodeIds', () => {
  it('copies ids from the previous document when the editor stripped them', () => {
    const original: LexicalNodeLike = {
      type: 'root',
      $: { mpcmsId: 'root' },
      children: [paragraph('Hello EN', 'p1'), paragraph('Heading EN', 'h1')],
    }
    const incoming: LexicalNodeLike = {
      type: 'root',
      children: [paragraph('Witaj PL'), paragraph('Naglowek PL')],
    }

    const restored = restoreNodeIds(incoming, original)
    expect(readMpcmsId(restored)).toBe('root')
    expect(readMpcmsId(restored?.children?.[0])).toBe('p1')
    expect(readMpcmsId(restored?.children?.[1])).toBe('h1')
    expect(restored?.mpcmsId).toBeUndefined()
    expect(restored?.children?.[0]?.mpcmsId).toBeUndefined()
    expect(restored?.children?.[0]?.children?.[0]?.text).toBe('Witaj PL')
  })

  it('does not steal an id that another incoming node already kept', () => {
    const original: LexicalNodeLike = {
      type: 'root',
      children: [paragraph('First', 'p1'), paragraph('Second', 'p2')],
    }
    const incoming: LexicalNodeLike = {
      type: 'root',
      children: [paragraph('New'), paragraph('First', 'p1')],
    }

    const restored = restoreNodeIds(incoming, original)
    expect(readMpcmsId(restored?.children?.[0])).toBeUndefined()
    expect(readMpcmsId(restored?.children?.[1])).toBe('p1')
  })

  it('restores ids stored only in Lexical node state', () => {
    const original: LexicalNodeLike = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          $: { mpcmsId: 'p1' },
          children: [{ type: 'text', text: 'Hello EN' }],
        },
      ],
    }
    const incoming: LexicalNodeLike = {
      type: 'root',
      children: [{ type: 'paragraph', children: [{ type: 'text', text: 'Witaj PL' }] }],
    }

    const restored = restoreNodeIds(incoming, original)
    expect(readMpcmsId(restored?.children?.[0])).toBe('p1')
    expect(restored?.children?.[0]?.mpcmsId).toBeUndefined()
    expect(restored?.children?.[0]?.$).toEqual({ mpcmsId: 'p1' })
    expect(restored?.children?.[0]?.children?.[0]?.text).toBe('Witaj PL')
  })

  it('moves a legacy top-level id into node state', () => {
    const original: LexicalNodeLike = {
      type: 'root',
      children: [{ type: 'paragraph', mpcmsId: 'old', children: [{ type: 'text', text: 'Hello EN' }] }],
    }
    const incoming: LexicalNodeLike = {
      type: 'root',
      children: [{ type: 'paragraph', mpcmsId: 'kept', children: [{ type: 'text', text: 'Hello PL' }] }],
    }

    const restored = restoreNodeIds(incoming, original)
    expect(readMpcmsId(restored?.children?.[0])).toBe('kept')
    expect(restored?.children?.[0]?.mpcmsId).toBeUndefined()
    expect(restored?.children?.[0]?.$).toEqual({ mpcmsId: 'kept' })
  })
})
