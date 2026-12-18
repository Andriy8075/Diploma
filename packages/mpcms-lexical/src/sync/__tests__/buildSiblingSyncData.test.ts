import { describe, expect, it } from 'vitest'

import { buildSiblingSyncData } from '../createStructureSyncHook.js'
import type { LexicalNodeLike } from '../types.js'

describe('buildSiblingSyncData', () => {
  const syncedRoot: LexicalNodeLike = {
    type: 'root',
    children: [{ type: 'paragraph', mpcmsId: 'a', children: [{ type: 'text', text: 'x' }] }],
  }

  it('bootstraps empty title from source', () => {
    const data = buildSiblingSyncData({
      fieldPath: 'content',
      sourceDoc: { title: 'UK Title', content: { root: syncedRoot } },
      siblingDoc: { title: '', content: null },
      syncedRoot,
      bootstrapLocalizedFields: ['title'],
    })

    expect(data.title).toBe('UK Title')
    expect(data.content).toEqual({ root: syncedRoot })
  })

  it('does not overwrite existing sibling title', () => {
    const data = buildSiblingSyncData({
      fieldPath: 'content',
      sourceDoc: { title: 'UK Title' },
      siblingDoc: { title: 'EN Title' },
      syncedRoot,
      bootstrapLocalizedFields: ['title'],
    })

    expect(data.title).toBeUndefined()
    expect(data.content).toBeDefined()
  })

  it('bootstraps when sibling title is missing (no fallback)', () => {
    const data = buildSiblingSyncData({
      fieldPath: 'content',
      sourceDoc: { title: 'UK Title' },
      siblingDoc: {},
      syncedRoot,
    })

    expect(data.title).toBe('UK Title')
  })
})
