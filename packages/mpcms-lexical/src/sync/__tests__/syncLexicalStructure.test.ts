import { describe, expect, it } from 'vitest'

import { ensureNodeIds } from '../../ids/ensureNodeIds.js'
import { readMpcmsId } from '../../ids/nodeId.js'
import { syncLexicalStructure } from '../syncLexicalStructure.js'
import type { LexicalNodeLike } from '../types.js'

const idsOf = (nodes: LexicalNodeLike[] | undefined) => nodes?.map((node) => readMpcmsId(node))

describe('ensureNodeIds', () => {
  it('assigns mpcmsId to paragraph nodes and keeps existing ids', () => {
    const root: LexicalNodeLike = {
      type: 'root',
      children: [
        { type: 'paragraph', children: [{ type: 'text', text: 'Hello' }] },
        { type: 'paragraph', $: { mpcmsId: 'keep-me' }, children: [{ type: 'text', text: 'World' }] },
      ],
    }

    const result = ensureNodeIds(root)
    expect(readMpcmsId(result?.children?.[0])).toEqual(expect.any(String))
    expect(readMpcmsId(result?.children?.[1])).toBe('keep-me')
    expect(result?.children?.[1]).not.toHaveProperty('mpcmsId')
  })
})

describe('syncLexicalStructure', () => {
  it('reorders target children to match source and preserves content', () => {
    const source: LexicalNodeLike = {
      type: 'root',
      children: [
        { type: 'paragraph', $: { mpcmsId: 'a' }, children: [{ type: 'text', text: 'UK A' }] },
        { type: 'paragraph', $: { mpcmsId: 'b' }, children: [{ type: 'text', text: 'UK B' }] },
      ],
    }

    const target: LexicalNodeLike = {
      type: 'root',
      children: [
        { type: 'paragraph', $: { mpcmsId: 'b' }, children: [{ type: 'text', text: 'EN B' }] },
        { type: 'paragraph', $: { mpcmsId: 'a' }, children: [{ type: 'text', text: 'EN A' }] },
      ],
    }

    const synced = syncLexicalStructure(source, target)

    expect(idsOf(synced.children)).toEqual(['a', 'b'])
    expect(synced.children?.every((child) => !('mpcmsId' in child))).toBe(true)
    expect((synced.children?.[0] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'EN A' })
    expect((synced.children?.[1] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'EN B' })
  })

  it('adds missing nodes and removes extras', () => {
    const source: LexicalNodeLike = {
      type: 'root',
      children: [
        { type: 'paragraph', $: { mpcmsId: 'a' }, children: [{ type: 'text', text: 'UK A' }] },
        { type: 'quote', $: { mpcmsId: 'c' }, children: [{ type: 'text', text: 'UK C' }] },
      ],
    }

    const target: LexicalNodeLike = {
      type: 'root',
      children: [
        { type: 'paragraph', $: { mpcmsId: 'a' }, children: [{ type: 'text', text: 'EN A' }] },
        { type: 'paragraph', $: { mpcmsId: 'gone' }, children: [{ type: 'text', text: 'EN gone' }] },
      ],
    }

    const synced = syncLexicalStructure(source, target)

    expect(idsOf(synced.children)).toEqual(['a', 'c'])
    expect(synced.children?.[1]?.type).toBe('quote')
    expect((synced.children?.[0] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'EN A' })
    expect((synced.children?.[1] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'UK C' })
  })

  it('clones full source tree when target is empty', () => {
    const source: LexicalNodeLike = {
      type: 'root',
      version: 1,
      children: [
        { type: 'paragraph', $: { mpcmsId: 'a' }, children: [{ type: 'text', text: 'UK A', version: 1 }] },
        { type: 'paragraph', $: { mpcmsId: 'b' }, children: [{ type: 'text', text: 'UK B', version: 1 }] },
      ],
    }

    const synced = syncLexicalStructure(source, null)

    expect(idsOf(synced.children)).toEqual(['a', 'b'])
    expect(synced.children?.every((child) => !('mpcmsId' in child))).toBe(true)
    expect((synced.children?.[0] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'UK A' })
    expect((synced.children?.[1] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'UK B' })
  })
})
