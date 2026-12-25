import { getPayload, type Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

import config from '../../src/payload.config'

let payload: Payload

const paragraph = (mpcmsId: string, text: string) => ({
  type: 'paragraph',
  $: { mpcmsId },
  version: 1,
  children: [{ type: 'text', text, version: 1 }],
})

const richText = (children: ReturnType<typeof paragraph>[]) => ({
  root: {
    type: 'root',
    direction: 'ltr',
    format: '',
    indent: 0,
    version: 1,
    children,
  },
})

function idsOf(doc: any): string[] {
  return (doc?.content?.root?.children ?? [])
    .map((c: any) => c?.$?.mpcmsId)
    .filter(Boolean)
}

describe('Pages structure sync', () => {
  beforeAll(async () => {
    payload = await getPayload({ config })
  })

  it('creates a uk page and propagates structure + title bootstrap to other locales', async () => {
    const slug = `sync-create-${Date.now()}`
    const doc = await payload.create({
      collection: 'pages',
      locale: 'uk',
      overrideAccess: true,
      data: {
        title: 'UK Title',
        slug,
        content: richText([paragraph('n1', 'First'), paragraph('n2', 'Second')]),
      },
    })

    expect(doc.id).toBeDefined()

    for (const locale of ['uk', 'en', 'de', 'pl'] as const) {
      const d = await payload.findByID({
        collection: 'pages',
        id: doc.id,
        locale,
        depth: 0,
        overrideAccess: true,
        fallbackLocale: false,
      })
      expect(idsOf(d)).toEqual(['n1', 'n2'])
      expect((d as any).title).toBeTruthy()
    }
  })

  it('reorders nodes on uk and mirrors order on en', async () => {
    const slug = `sync-reorder-${Date.now()}`
    const created = await payload.create({
      collection: 'pages',
      locale: 'uk',
      overrideAccess: true,
      data: {
        title: 'Reorder UK',
        slug,
        content: richText([paragraph('a', 'A'), paragraph('b', 'B'), paragraph('c', 'C')]),
      },
    })

    // Give EN its own translated texts while keeping structure
    await payload.update({
      collection: 'pages',
      id: created.id,
      locale: 'en',
      overrideAccess: true,
      context: { mpcmsSkipStructureSync: true },
      data: {
        title: 'Reorder EN',
        content: richText([
          paragraph('a', 'A-en'),
          paragraph('b', 'B-en'),
          paragraph('c', 'C-en'),
        ]),
      },
    })

    await payload.update({
      collection: 'pages',
      id: created.id,
      locale: 'uk',
      overrideAccess: true,
      data: {
        content: richText([paragraph('c', 'C'), paragraph('a', 'A'), paragraph('b', 'B')]),
      },
    })

    const en = await payload.findByID({
      collection: 'pages',
      id: created.id,
      locale: 'en',
      depth: 0,
      overrideAccess: true,
      fallbackLocale: false,
    })

    expect(idsOf(en)).toEqual(['c', 'a', 'b'])
    const texts = (en as any).content.root.children.map(
      (n: any) => n.children?.[0]?.text,
    )
    expect(texts).toEqual(['C-en', 'A-en', 'B-en'])
  })

  it('deletes a node on uk and removes it on de', async () => {
    const slug = `sync-delete-${Date.now()}`
    const created = await payload.create({
      collection: 'pages',
      locale: 'uk',
      overrideAccess: true,
      data: {
        title: 'Delete UK',
        slug,
        content: richText([paragraph('keep', 'Keep'), paragraph('drop', 'Drop')]),
      },
    })

    await payload.update({
      collection: 'pages',
      id: created.id,
      locale: 'uk',
      overrideAccess: true,
      data: {
        content: richText([paragraph('keep', 'Keep')]),
      },
    })

    const de = await payload.findByID({
      collection: 'pages',
      id: created.id,
      locale: 'de',
      depth: 0,
      overrideAccess: true,
      fallbackLocale: false,
    })

    expect(idsOf(de)).toEqual(['keep'])
  })

  it('adds a node on uk and inserts it on pl', async () => {
    const slug = `sync-add-${Date.now()}`
    const created = await payload.create({
      collection: 'pages',
      locale: 'uk',
      overrideAccess: true,
      data: {
        title: 'Add UK',
        slug,
        content: richText([paragraph('only', 'Only')]),
      },
    })

    await payload.update({
      collection: 'pages',
      id: created.id,
      locale: 'uk',
      overrideAccess: true,
      data: {
        content: richText([
          paragraph('only', 'Only'),
          paragraph('new', 'New paragraph'),
        ]),
      },
    })

    const pl = await payload.findByID({
      collection: 'pages',
      id: created.id,
      locale: 'pl',
      depth: 0,
      overrideAccess: true,
      fallbackLocale: false,
    })

    expect(idsOf(pl)).toEqual(['only', 'new'])
  })

  it('returns the post-sync updatedAt after create and update', async () => {
    const slug = `sync-updated-at-${Date.now()}`
    const created = await payload.create({
      collection: 'pages',
      locale: 'uk',
      overrideAccess: true,
      data: {
        title: 'UpdatedAt UK',
        slug,
        content: richText([paragraph('only', 'Only')]),
      },
    })

    const storedAfterCreate = await payload.findByID({
      collection: 'pages',
      id: created.id,
      locale: 'uk',
      depth: 0,
      overrideAccess: true,
      fallbackLocale: false,
    })
    expect(created.updatedAt).toBe(storedAfterCreate.updatedAt)

    const updated = await payload.update({
      collection: 'pages',
      id: created.id,
      locale: 'uk',
      overrideAccess: true,
      data: {
        content: richText([
          paragraph('only', 'Only'),
          paragraph('new', 'New paragraph'),
        ]),
      },
    })

    const storedAfterUpdate = await payload.findByID({
      collection: 'pages',
      id: created.id,
      locale: 'uk',
      depth: 0,
      overrideAccess: true,
      fallbackLocale: false,
    })
    expect(updated.updatedAt).toBe(storedAfterUpdate.updatedAt)
  })

  it('keeps english text when polish is saved without mpcmsIds', async () => {
    const slug = `sync-locale-text-${Date.now()}`
    const created = await payload.create({
      collection: 'pages',
      locale: 'uk',
      overrideAccess: true,
      data: {
        title: 'Locale UK',
        slug,
        content: richText([paragraph('p1', 'Hello UK')]),
      },
    })

    await payload.update({
      collection: 'pages',
      id: created.id,
      locale: 'en',
      overrideAccess: true,
      data: {
        title: 'Locale EN',
        content: richText([paragraph('p1', 'Hello EN')]),
      },
    })

    await payload.update({
      collection: 'pages',
      id: created.id,
      locale: 'pl',
      overrideAccess: true,
      data: {
        title: 'Locale PL',
        content: {
          root: {
            type: 'root',
            direction: 'ltr',
            format: '',
            indent: 0,
            version: 1,
            children: [
              {
                type: 'paragraph',
                version: 1,
                children: [{ type: 'text', text: 'Witaj PL', version: 1 }],
              },
            ],
          },
        },
      },
    })

    const en = await payload.findByID({
      collection: 'pages',
      id: created.id,
      locale: 'en',
      depth: 0,
      overrideAccess: true,
      fallbackLocale: false,
    })
    const pl = await payload.findByID({
      collection: 'pages',
      id: created.id,
      locale: 'pl',
      depth: 0,
      overrideAccess: true,
      fallbackLocale: false,
    })
    const uk = await payload.findByID({
      collection: 'pages',
      id: created.id,
      locale: 'uk',
      depth: 0,
      overrideAccess: true,
      fallbackLocale: false,
    })

    expect((en as any).content.root.children[0].children[0].text).toBe('Hello EN')
    expect((uk as any).content.root.children[0].children[0].text).toBe('Hello UK')
    expect((pl as any).content.root.children[0].children[0].text).toBe('Witaj PL')
    expect(idsOf(en)).toEqual(idsOf(pl))
  })
})
