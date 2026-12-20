import { describe, expect, it } from 'vitest'

import { ensureNodeIds } from '../ensureNodeIds.js'
import { readMpcmsId } from '../nodeId.js'
import type { LexicalNodeLike } from '../../sync/types.js'

describe('ensureNodeIds', () => {
  it('is idempotent when ids already exist', () => {
    const root: LexicalNodeLike = {
      type: 'root',
      children: [{ type: 'paragraph', mpcmsId: 'stable', children: [{ type: 'text', text: 'x' }] }],
    }
    const once = ensureNodeIds(root)
    const twice = ensureNodeIds(once)
    expect(readMpcmsId(twice?.children?.[0])).toBe('stable')
    expect(twice?.children?.[0]?.mpcmsId).toBeUndefined()
    expect(twice?.children?.[0]?.$).toEqual({ mpcmsId: 'stable' })
  })

  it('does not assign ids to text or linebreak nodes', () => {
    const root: LexicalNodeLike = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            { type: 'text', text: 'Hello' },
            { type: 'linebreak' },
          ],
        },
      ],
    }
    const result = ensureNodeIds(root)
    const paragraph = result?.children?.[0]
    expect(readMpcmsId(paragraph)).toEqual(expect.any(String))
    expect(paragraph?.mpcmsId).toBeUndefined()
    expect(paragraph?.$).toEqual({ mpcmsId: readMpcmsId(paragraph) })
    expect(paragraph?.children?.[0]?.mpcmsId).toBeUndefined()
    expect(paragraph?.children?.[0]?.$).toBeUndefined()
    expect(paragraph?.children?.[1]?.mpcmsId).toBeUndefined()
  })

  it('assigns ids inside nested lists', () => {
    const root: LexicalNodeLike = {
      type: 'root',
      children: [
        {
          type: 'list',
          listType: 'number',
          children: [
            {
              type: 'listitem',
              children: [{ type: 'text', text: 'one' }],
            },
          ],
        },
      ],
    }
    const result = ensureNodeIds(root)
    expect(readMpcmsId(result?.children?.[0])).toEqual(expect.any(String))
    expect(readMpcmsId(result?.children?.[0]?.children?.[0])).toEqual(expect.any(String))
    expect(result?.children?.[0]?.mpcmsId).toBeUndefined()
    expect(result?.children?.[0]?.children?.[0]?.mpcmsId).toBeUndefined()
  })

  it('returns null for null input', () => {
    expect(ensureNodeIds(null)).toBeNull()
  })
})
