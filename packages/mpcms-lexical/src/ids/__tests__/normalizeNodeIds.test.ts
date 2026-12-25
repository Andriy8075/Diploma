import { describe, expect, it } from 'vitest'

import { normalizeNodeIds } from '../nodeId.js'
import type { LexicalNodeLike } from '../../sync/types.js'

describe('normalizeNodeIds', () => {
  it('keeps ids in node state', () => {
    const root: LexicalNodeLike = {
      type: 'root',
      $: { mpcmsId: 'root' },
      children: [
        {
          type: 'paragraph',
          $: { mpcmsId: 'p1' },
          children: [{ type: 'text', text: 'Hello' }],
        },
      ],
    }
    const normalized = normalizeNodeIds(root)

    expect(normalized?.$).toEqual({ mpcmsId: 'root' })
    expect(normalized?.children?.[0]?.$).toEqual({ mpcmsId: 'p1' })
  })

  it('leaves nodes without a node-state id unchanged', () => {
    const paragraph: LexicalNodeLike = {
      type: 'paragraph',
      children: [{ type: 'text', text: 'Hello' }],
    }
    const normalized = normalizeNodeIds(paragraph)

    expect(normalized?.$).toBeUndefined()
    expect(normalized?.children?.[0]?.text).toBe('Hello')
  })
})
