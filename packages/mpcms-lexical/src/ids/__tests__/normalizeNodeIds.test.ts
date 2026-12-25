import { describe, expect, it } from 'vitest'

import { normalizeNodeIds } from '../nodeId.js'
import type { LexicalNodeLike } from '../../sync/types.js'

describe('normalizeNodeIds', () => {
  it('keeps ids in node state and drops a parent-level mpcmsId', () => {
    const root: LexicalNodeLike = {
      type: 'root',
      $: { mpcmsId: 'root' },
      mpcmsId: 'ignored-root',
      children: [
        {
          type: 'paragraph',
          $: { mpcmsId: 'p1' },
          mpcmsId: 'ignored-p1',
          children: [{ type: 'text', text: 'Hello' }],
        },
      ],
    }
    const normalized = normalizeNodeIds(root)

    expect(normalized).not.toHaveProperty('mpcmsId')
    expect(normalized?.$).toEqual({ mpcmsId: 'root' })
    expect(normalized?.children?.[0]).not.toHaveProperty('mpcmsId')
    expect(normalized?.children?.[0]?.$).toEqual({ mpcmsId: 'p1' })
  })

  it('does not copy a parent-level mpcmsId into node state', () => {
    const paragraph: LexicalNodeLike = {
      type: 'paragraph',
      mpcmsId: 'outer',
    }
    const normalized = normalizeNodeIds(paragraph)

    expect(normalized).not.toHaveProperty('mpcmsId')
    expect(normalized?.$).toBeUndefined()
  })
})
