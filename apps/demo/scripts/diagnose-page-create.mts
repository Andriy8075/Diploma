import { getPayload } from 'payload'
import config from '../src/payload.config.ts'

const minimalContent = {
  root: {
    type: 'root',
    children: [
      {
        type: 'paragraph',
        children: [{ type: 'text', text: 'Hello UK', version: 1 }],
        version: 1,
      },
    ],
    direction: 'ltr',
    format: '',
    indent: 0,
    version: 1,
  },
}

async function main() {
  const payload = await getPayload({ config })
  const slug = `diag-${Date.now()}`

  try {
    const doc = await payload.create({
      collection: 'pages',
      locale: 'uk',
      data: {
        title: 'Заголовок українською',
        slug,
        content: minimalContent,
      },
      overrideAccess: true,
    })
    console.log('CREATE_OK', doc.id)

    for (const locale of ['en', 'de', 'pl', 'uk'] as const) {
      const d = await payload.findByID({
        collection: 'pages',
        id: doc.id,
        locale,
        depth: 0,
        overrideAccess: true,
        fallbackLocale: false,
      })
      const root = (d as any).content?.root
      const ids = root?.children?.map((c: any) => c?.$?.mpcmsId) ?? []
      console.log(locale, { title: (d as any).title, ids })
    }
  } catch (err: any) {
    console.error('CREATE_FAIL')
    console.error(err?.message)
    console.error(JSON.stringify(err?.data ?? err?.cause ?? null, null, 2))
    process.exitCode = 1
  }

  process.exit()
}

main()
