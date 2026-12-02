import { describe, expect, it } from 'vitest'

import { ensureNodeIds } from '../../ids/ensureNodeIds.js'
import { syncLexicalStructure } from '../syncLexicalStructure.js'
import type { LexicalNodeLike } from '../types.js'

describe('ensureNodeIds', () => {
  it('assigns mpcmsId to paragraph nodes and keeps existing ids', () => {
    const root: LexicalNodeLike = {
      type: 'root',
      children: [
        { type: 'paragraph', children: [{ type: 'text', text: 'Hello' }] },
        { type: 'paragraph', mpcmsId: 'keep-me', children: [{ type: 'text', text: 'World' }] },
      ],
    }

    const result = ensureNodeIds(root)
    expect(result?.children?.[0]?.mpcmsId).toEqual(expect.any(String))
    expect(result?.children?.[1]?.mpcmsId).toBe('keep-me')
  })
})

describe('syncLexicalStructure', () => {
  it('reorders target children to match source and preserves content', () => {
    const source: LexicalNodeLike = {
      type: 'root',
      children: [
        { type: 'paragraph', mpcmsId: 'a', children: [{ type: 'text', text: 'UK A' }] },
        { type: 'paragraph', mpcmsId: 'b', children: [{ type: 'text', text: 'UK B' }] },
      ],
    }

    const target: LexicalNodeLike = {
      type: 'root',
      children: [
        { type: 'paragraph', mpcmsId: 'b', children: [{ type: 'text', text: 'EN B' }] },
        { type: 'paragraph', mpcmsId: 'a', children: [{ type: 'text', text: 'EN A' }] },
      ],
    }

    const { target: synced, reordered } = syncLexicalStructure(source, target)

    expect(reordered).toBe(true)
    expect(synced.children?.map((c) => c.mpcmsId)).toEqual(['a', 'b'])
    expect((synced.children?.[0] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'EN A' })
    expect((synced.children?.[1] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'EN B' })
  })

  it('adds missing nodes and removes extras', () => {
    const source: LexicalNodeLike = {
      type: 'root',
      children: [
        { type: 'paragraph', mpcmsId: 'a', children: [{ type: 'text', text: 'UK A' }] },
        { type: 'quote', mpcmsId: 'c', children: [{ type: 'text', text: 'UK C' }] },
      ],
    }

    const target: LexicalNodeLike = {
      type: 'root',
      children: [
        { type: 'paragraph', mpcmsId: 'a', children: [{ type: 'text', text: 'EN A' }] },
        { type: 'paragraph', mpcmsId: 'gone', children: [{ type: 'text', text: 'EN gone' }] },
      ],
    }

    const { target: synced, added, removed } = syncLexicalStructure(source, target)

    expect(removed).toEqual(['gone'])
    expect(added).toEqual(['c'])
    expect(synced.children?.map((c) => c.mpcmsId)).toEqual(['a', 'c'])
    expect(synced.children?.[1]?.type).toBe('quote')
    expect((synced.children?.[0] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'EN A' })
  })
})
