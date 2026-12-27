import type { CollectionAfterChangeHook, CollectionBeforeChangeHook } from 'payload'

import { ensureNodeIds } from '../ids/ensureNodeIds.js'
import { syncLexicalStructure } from './syncLexicalStructure.js'
import type { LexicalNodeLike, LexicalRichText } from './types.js'

export type StructureSyncHookOptions = {
  /** Localized richText field name, e.g. `content` */
  fieldPath: string
}

type LocaleMap<T> = Record<string, T | null | undefined>

const localeCodes = (req: { payload: { config: { localization?: unknown } } }): string[] => {
  const localization = req.payload.config.localization as
    | { locales: Array<{ code: string }> }
    | false
    | undefined
  if (!localization) return []
  return localization.locales.map((locale) => locale.code)
}

const asRichText = (value: unknown): LexicalRichText | undefined => {
  if (!value || typeof value !== 'object') return undefined
  return value as LexicalRichText
}

/**
 * Ensures mpcmsIds on the incoming localized rich text and prepares every
 * locale so Payload can persist the edited language and its siblings together.
 */
export const createEnsureIdsBeforeChangeHook = (
  options: StructureSyncHookOptions,
): CollectionBeforeChangeHook => {
  const { fieldPath } = options

  return async ({ data, req, collection, originalDoc, operation, context }) => {
    const currentLocale = req.locale as string
    req.context = { ...req.context, mpcmsOperationLocale: currentLocale }

    const incomingField = asRichText(data[fieldPath])
    const incomingRoot = incomingField?.root
    const existingRoot = asRichText(originalDoc?.[fieldPath])?.root
    const sourceRoot = incomingRoot
      ? ensureNodeIds(incomingRoot)
      : existingRoot
        ? ensureNodeIds(existingRoot)
        : undefined

    if (!sourceRoot) {
      return data
    }

    const dataWithIds = incomingRoot
      ? {
          ...data,
          [fieldPath]: { root: sourceRoot },
        }
      : data

    if (context?.mpcmsSkipStructureSync) {
      return dataWithIds
    }

    const locales = localeCodes(req)
    if (locales.length === 0 || currentLocale === 'all') {
      return dataWithIds
    }

    const contentByLocale: Record<string, { root: LexicalNodeLike }> = {}
    const titleByLocale: Record<string, unknown> = {}
    const incomingTitle = data.title
    const currentTitle = incomingTitle !== undefined ? incomingTitle : originalDoc?.title

    if (operation === 'create') {
      for (const locale of locales) {
        contentByLocale[locale] = { root: structuredClone(sourceRoot) }
        if (currentTitle !== undefined) {
          titleByLocale[locale] = currentTitle
        }
      }
    } else {
      const allLocalesDoc = await req.payload.findByID({
        collection: collection.slug,
        id: originalDoc!.id,
        locale: 'all',
        depth: 0,
        overrideAccess: true,
        fallbackLocale: false,
        req,
      })

      const contentAll = (allLocalesDoc[fieldPath] || {}) as LocaleMap<LexicalRichText>
      const titleAll = (allLocalesDoc.title || {}) as LocaleMap<unknown>

      for (const locale of locales) {
        if (locale === currentLocale) {
          contentByLocale[locale] = { root: sourceRoot }
          if (currentTitle !== undefined) {
            titleByLocale[locale] = currentTitle
          } else if (titleAll[locale] !== undefined) {
            titleByLocale[locale] = titleAll[locale]
          }
          continue
        }

        contentByLocale[locale] = {
          root: syncLexicalStructure(sourceRoot, contentAll[locale]?.root),
        }

        const siblingTitle = titleAll[locale]
        if (siblingTitle) {
          titleByLocale[locale] = siblingTitle
        } else if (currentTitle) {
          titleByLocale[locale] = currentTitle
        }
      }
    }

    req.locale = 'all'

    return {
      ...dataWithIds,
      [fieldPath]: contentByLocale,
      ...(Object.keys(titleByLocale).length > 0 ? { title: titleByLocale } : {}),
    }
  }
}

/**
 * Restore the locale that was active before the all-locale write.
 */
export const createStructureSyncAfterChangeHook = (
  _options: StructureSyncHookOptions,
): CollectionAfterChangeHook => {
  return async ({ doc, req }) => {
    const currentLocale = req.context.mpcmsOperationLocale as string | undefined
    if (currentLocale) {
      req.locale = currentLocale
    }
    return doc
  }
}
