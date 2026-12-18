import { describe, expect, it } from 'vitest'

import { filterNodesByLocale } from '../filterNodesByLocale.js'
import { isNodeVisibleInLocale } from '../isNodeVisibleInLocale.js'

describe('isNodeVisibleInLocale', () => {
  it('defaults to visible when visibility is undefined or all', () => {
    expect(isNodeVisibleInLocale(undefined, 'uk')).toBe(true)
    expect(isNodeVisibleInLocale({ mode: 'all' }, 'en')).toBe(true)
  })

  it('include mode only allows listed locales', () => {
    expect(isNodeVisibleInLocale({ mode: 'include', locales: ['uk', 'en'] }, 'uk')).toBe(true)
    expect(isNodeVisibleInLocale({ mode: 'include', locales: ['uk', 'en'] }, 'de')).toBe(false)
  })

  it('exclude mode hides listed locales', () => {
    expect(isNodeVisibleInLocale({ mode: 'exclude', locales: ['pl'] }, 'uk')).toBe(true)
    expect(isNodeVisibleInLocale({ mode: 'exclude', locales: ['pl'] }, 'pl')).toBe(false)
  })
})

describe('filterNodesByLocale', () => {
  it('removes excluded nodes and keeps the rest', () => {
    const tree = {
      type: 'root',
      children: [
        { type: 'paragraph', mpcmsId: 'a', localeVisibility: { mode: 'all' as const } },
        {
          type: 'paragraph',
          mpcmsId: 'b',
          localeVisibility: { mode: 'exclude' as const, locales: ['en'] },
        },
        {
          type: 'paragraph',
          mpcmsId: 'c',
          localeVisibility: { mode: 'include' as const, locales: ['uk'] },
        },
      ],
    }

    const en = filterNodesByLocale(tree, 'en')
    expect(en?.children?.map((c) => (c as { mpcmsId?: string }).mpcmsId)).toEqual(['a'])

    const uk = filterNodesByLocale(tree, 'uk')
    expect(uk?.children?.map((c) => (c as { mpcmsId?: string }).mpcmsId)).toEqual(['a', 'b', 'c'])
  })
})
