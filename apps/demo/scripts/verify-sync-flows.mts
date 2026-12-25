/**
 * End-to-end Local API verification of multilingual structure sync flows.
 * Complements browser checks when admin login is unavailable to the agent.
 */
import { getPayload } from 'payload'
import config from '../src/payload.config.ts'

const paragraph = (mpcmsId: string, text: string) => ({
  type: 'paragraph',
  $: { mpcmsId },
  version: 1,
  children: [{ type: 'text', text, version: 1 }],
})

const upload = (mpcmsId: string, id: number | string) => ({
  type: 'upload',
  $: { mpcmsId },
  version: 1,
  relationTo: 'media',
  value: id,
  fields: {},
})

const richText = (children: any[]) => ({
  root: {
    type: 'root',
    direction: 'ltr',
    format: '',
    indent: 0,
    version: 1,
    children,
  },
})

function ids(doc: any) {
  return (doc?.content?.root?.children ?? []).map((c: any) => c?.$?.mpcmsId).filter(Boolean)
}

async function load(payload: any, id: any, locale: string) {
  return payload.findByID({
    collection: 'pages',
    id,
    locale,
    depth: 0,
    overrideAccess: true,
    fallbackLocale: false,
  })
}

async function main() {
  const payload = await getPayload({ config })
  const stamp = Date.now()

  // Optional media for upload node — skip if create fails
  let mediaId: number | string | null = null
  try {
    const media = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt: 'sync-test' },
      file: {
        data: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
          'base64',
        ),
        mimetype: 'image/png',
        name: `pixel-${stamp}.png`,
        size: 68,
      },
    })
    mediaId = media.id
  } catch (e: any) {
    console.warn('MEDIA_SKIP', e?.message)
  }

  const children: any[] = [
    paragraph('p1', 'Intro UK'),
    paragraph('p2', 'Body UK'),
  ]
  if (mediaId != null) children.splice(1, 0, upload('img1', mediaId))

  const created = await payload.create({
    collection: 'pages',
    locale: 'uk',
    overrideAccess: true,
    data: {
      title: `Verify ${stamp}`,
      slug: `verify-${stamp}`,
      content: richText(children),
    },
  })
  console.log('CREATE', created.id, 'ids', ids(created))

  for (const locale of ['en', 'de', 'pl']) {
    const d = await load(payload, created.id, locale)
    console.log('AFTER_CREATE', locale, ids(d), 'title=', d.title)
    if (JSON.stringify(ids(d)) !== JSON.stringify(ids(created))) {
      throw new Error(`structure mismatch on ${locale}`)
    }
  }

  // Reorder on uk
  const reordered = [...children].reverse()
  await payload.update({
    collection: 'pages',
    id: created.id,
    locale: 'uk',
    overrideAccess: true,
    data: { content: richText(reordered) },
  })
  const enAfterReorder = await load(payload, created.id, 'en')
  console.log('AFTER_REORDER en', ids(enAfterReorder))
  if (JSON.stringify(ids(enAfterReorder)) !== JSON.stringify(reordered.map((c) => c.$?.mpcmsId))) {
    throw new Error('reorder not mirrored')
  }

  // Delete first node on uk
  const afterDelete = reordered.slice(1)
  await payload.update({
    collection: 'pages',
    id: created.id,
    locale: 'uk',
    overrideAccess: true,
    data: { content: richText(afterDelete) },
  })
  const deAfterDelete = await load(payload, created.id, 'de')
  console.log('AFTER_DELETE de', ids(deAfterDelete))
  if (JSON.stringify(ids(deAfterDelete)) !== JSON.stringify(afterDelete.map((c) => c.$?.mpcmsId))) {
    throw new Error('delete not mirrored')
  }

  // Add node
  const afterAdd = [...afterDelete, paragraph('p3', 'New UK')]
  await payload.update({
    collection: 'pages',
    id: created.id,
    locale: 'uk',
    overrideAccess: true,
    data: { content: richText(afterAdd) },
  })
  const plAfterAdd = await load(payload, created.id, 'pl')
  console.log('AFTER_ADD pl', ids(plAfterAdd))
  if (JSON.stringify(ids(plAfterAdd)) !== JSON.stringify(afterAdd.map((c) => c.$?.mpcmsId))) {
    throw new Error('add not mirrored')
  }

  console.log('ALL_FLOWS_OK')
  process.exit(0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
