import { describe, expect, it } from 'vitest'

import { normalizeNodeIds } from '../nodeId.js'
import type { LexicalNodeLike } from '../../sync/types.js'

describe('normalizeNodeIds', () => {
  it('moves a top-level id into node state and removes the outer field', () => {
    const root: LexicalNodeLike = {
      type: 'root',
      mpcmsId: 'root',
      children: [
        {
          type: 'paragraph',
          mpcmsId: 'p1',
          children: [{ type: 'text', text: 'Hello' }],
        },
      ],
    }

    const normalized = normalizeNodeIds(root)
    expect(normalized?.mpcmsId).toBeUndefined()
    expect(normalized?.$).toEqual({ mpcmsId: 'root' })
    expect(normalized?.children?.[0]?.mpcmsId).toBeUndefined()
    expect(normalized?.children?.[0]?.$).toEqual({ mpcmsId: 'p1' })
  })

  it('keeps the node-state id when both copies exist', () => {
    const normalized = normalizeNodeIds({
      type: 'paragraph',
      mpcmsId: 'outer',
      $: { mpcmsId: 'inner' },
    })

    expect(normalized?.mpcmsId).toBeUndefined()
    expect(normalized?.$).toEqual({ mpcmsId: 'inner' })
  })
})
