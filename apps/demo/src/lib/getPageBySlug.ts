import config from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'

import type { Config, Page } from '@/payload-types'

export const LOCALES = ['uk', 'en', 'de', 'pl'] as const

export function resolveLocale(value: string | string[] | undefined): Config['locale'] {
  const raw = Array.isArray(value) ? value[0] : value
  if (raw && (LOCALES as readonly string[]).includes(raw)) {
    return raw as Config['locale']
  }
  return 'uk'
}

export const getPageBySlug = cache(async (slug: string, locale: Config['locale']): Promise<Page | null> => {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'pages',
    depth: 1,
    limit: 1,
    locale,
    where: {
      slug: {
        equals: slug,
      },
    },
  })

  return result.docs[0] ?? null
})
