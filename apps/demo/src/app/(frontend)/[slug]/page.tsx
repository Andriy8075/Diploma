import { filterNodesByLocale } from '@mpcms/lexical'
import { RichText } from '@payloadcms/richtext-lexical/react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { getPageBySlug, LOCALES, resolveLocale } from '@/lib/getPageBySlug'

export const dynamic = 'force-dynamic'

type Args = {
  params: Promise<{
    slug: string
  }>
  searchParams: Promise<{
    locale?: string | string[]
  }>
}

export async function generateMetadata({ params, searchParams }: Args): Promise<Metadata> {
  const { slug } = await params
  const { locale: localeParam } = await searchParams
  const page = await getPageBySlug(decodeURIComponent(slug), resolveLocale(localeParam))

  if (!page) {
    return { title: 'Page not found' }
  }

  return {
    title: page.title,
  }
}

export default async function PageBySlug({ params, searchParams }: Args) {
  const { slug } = await params
  const { locale: localeParam } = await searchParams
  const locale = resolveLocale(localeParam)
  const page = await getPageBySlug(decodeURIComponent(slug), locale)

  if (!page) {
    notFound()
  }

  const filteredRoot = page.content?.root
    ? filterNodesByLocale(page.content.root, locale)
    : null

  return (
    <article className="page">
      <p className="page__nav">
        <Link href="/">MPCMS Demo</Link>
        <span className="page__locales">
          {LOCALES.map((code) => (
            <Link
              href={code === 'uk' ? `/${page.slug}` : `/${page.slug}?locale=${code}`}
              key={code}
              aria-current={code === locale ? 'page' : undefined}
            >
              {code}
            </Link>
          ))}
        </span>
      </p>
      <h1>{page.title}</h1>
      {filteredRoot ? (
        <RichText
          data={{
            ...page.content,
            root: filteredRoot,
          }}
        />
      ) : null}
    </article>
  )
}
