import { describe, expect, it, vi } from 'vitest'

import { applyTranslationUnits } from '../apply.js'
import type { TranslationUnit } from '../types.js'

describe('applyTranslationUnits', () => {
  it('updates lexical text by mpcmsId and skips source locale', async () => {
    const doc = {
      id: 10,
      content: {
        root: {
          type: 'root',
          children: [
            {
              type: 'paragraph',
              $: { mpcmsId: 'p1' },
              children: [{ type: 'text', text: 'Old EN' }],
            },
          ],
        },
      },
    }

    const update = vi.fn().mockResolvedValue(doc)
    const payload = {
      findByID: vi.fn().mockResolvedValue(doc),
      update,
    } as any

    const units: TranslationUnit[] = [
      {
        collection: 'pages',
        docId: 10,
        fieldPath: 'content',
        mpcmsId: 'p1',
        locale: 'uk',
        sourceLocale: 'uk',
        sourceText: 'UK',
        text: 'UK',
        status: 'translated',
        sourceHash: 'x',
      },
      {
        collection: 'pages',
        docId: 10,
        fieldPath: 'content',
        mpcmsId: 'p1',
        locale: 'en',
        sourceLocale: 'uk',
        sourceText: 'UK',
        text: 'New EN',
        status: 'translated',
        sourceHash: 'x',
      },
    ]

    const updated = await applyTranslationUnits(payload, units)
    expect(updated).toBe(1)
    expect(update).toHaveBeenCalledTimes(1)
    const call = update.mock.calls[0][0]
    expect(call.locale).toBe('en')
    const paragraph = call.data.content.root.children[0]
    expect(paragraph.children[0].text).toBe('New EN')
  })

  it('updates plain string fields', async () => {
    const doc = { id: 11, title: '' }
    const update = vi.fn().mockResolvedValue(doc)
    const payload = {
      findByID: vi.fn().mockResolvedValue(doc),
      update,
    } as any

    await applyTranslationUnits(payload, [
      {
        collection: 'pages',
        docId: 11,
        fieldPath: 'title',
        locale: 'en',
        sourceLocale: 'uk',
        sourceText: 'UK Title',
        text: 'EN Title',
        status: 'translated',
        sourceHash: 'x',
      },
    ])

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { title: 'EN Title' },
        locale: 'en',
      }),
    )
  })
})
