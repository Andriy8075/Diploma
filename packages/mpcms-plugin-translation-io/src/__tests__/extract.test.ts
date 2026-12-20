import { describe, expect, it } from 'vitest'

import { extractTranslatableUnits } from '../extract.js'
import { hashText } from '../hash.js'

describe('hashText', () => {
  it('is stable for the same input', () => {
    expect(hashText('hello')).toBe(hashText('hello'))
    expect(hashText('hello')).not.toBe(hashText('world'))
  })
})

describe('extractTranslatableUnits', () => {
  it('extracts plain string fields', () => {
    const units = extractTranslatableUnits({
      collection: 'pages',
      doc: { id: 1, title: 'Hello' },
      primaryLocale: 'uk',
      targetLocales: ['uk', 'en'],
    })

    expect(units).toHaveLength(2)
    expect(units.find((u) => u.locale === 'en')).toMatchObject({
      fieldPath: 'title',
      sourceText: 'Hello',
      text: '',
      status: 'untranslated',
    })
  })

  it('extracts lexical nodes by mpcmsId', () => {
    const units = extractTranslatableUnits({
      collection: 'pages',
      doc: {
        id: 2,
        content: {
          root: {
            type: 'root',
            children: [
              {
                type: 'paragraph',
                $: { mpcmsId: 'p1' },
                children: [{ type: 'text', text: 'Paragraph one' }],
              },
            ],
          },
        },
      },
      primaryLocale: 'uk',
      targetLocales: ['en'],
    })

    expect(units.some((u) => u.mpcmsId === 'p1' && u.sourceText === 'Paragraph one')).toBe(true)
  })
})
