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
        { type: 'paragraph', mpcmsId: 'keep-me', children: [{ type: 'text', text: 'World' }] },
      ],
    }

    const result = ensureNodeIds(root)
    expect(readMpcmsId(result?.children?.[0])).toEqual(expect.any(String))
    expect(readMpcmsId(result?.children?.[1])).toBe('keep-me')
    expect(result?.children?.[1]?.mpcmsId).toBeUndefined()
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
    expect(idsOf(synced.children)).toEqual(['a', 'b'])
    expect(synced.children?.every((child) => child.mpcmsId === undefined)).toBe(true)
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
    expect(idsOf(synced.children)).toEqual(['a', 'c'])
    expect(synced.children?.[1]?.type).toBe('quote')
    // Existing EN content preserved; new node cloned from source
    expect((synced.children?.[0] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'EN A' })
    expect((synced.children?.[1] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'UK C' })
  })

  it('keeps existing target text when the editor stripped mpcmsIds', () => {
    const source: LexicalNodeLike = {
      type: 'root',
      children: [
        { type: 'paragraph', mpcmsId: 'a', children: [{ type: 'text', text: 'Witaj PL' }] },
        { type: 'heading', mpcmsId: 'h', tag: 'h2', children: [{ type: 'text', text: 'Naglowek PL' }] },
      ],
    }

    const target: LexicalNodeLike = {
      type: 'root',
      children: [
        { type: 'paragraph', children: [{ type: 'text', text: 'Hello EN' }] },
        { type: 'heading', tag: 'h2', children: [{ type: 'text', text: 'Heading EN' }] },
      ],
    }

    const { target: synced } = syncLexicalStructure(source, target)

    expect((synced.children?.[0] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'Hello EN' })
    expect((synced.children?.[1] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'Heading EN' })
    expect(idsOf(synced.children)).toEqual(['a', 'h'])
  })

  it('clones full source tree when target is empty', () => {
    const source: LexicalNodeLike = {
      type: 'root',
      version: 1,
      children: [
        { type: 'paragraph', mpcmsId: 'a', children: [{ type: 'text', text: 'UK A', version: 1 }] },
        { type: 'paragraph', mpcmsId: 'b', children: [{ type: 'text', text: 'UK B', version: 1 }] },
      ],
    }

    const { target: synced, added } = syncLexicalStructure(source, null)

    expect(added).toEqual(['a', 'b'])
    expect(idsOf(synced.children)).toEqual(['a', 'b'])
    expect(synced.children?.every((child) => child.mpcmsId === undefined)).toBe(true)
    expect((synced.children?.[0] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'UK A' })
    expect((synced.children?.[1] as LexicalNodeLike).children?.[0]).toMatchObject({ text: 'UK B' })
  })
})
