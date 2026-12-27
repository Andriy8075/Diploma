import type { CollectionAfterChangeHook, CollectionBeforeChangeHook } from 'payload'

import { ensureNodeIds } from '../ids/ensureNodeIds.js'
import type { LexicalNodeLike, LexicalRichText } from './types.js'

export type StructureSyncHookOptions = {
  /** Localized richText field name, e.g. `content` */
  fieldPath: string
}

export const localeCodes = (req: { payload: { config: { localization?: unknown } } }): string[] => {
  const localization = req.payload.config.localization as
    | { locales: Array<{ code: string }> }
    | false
    | undefined
  if (!localization) return []
  return localization.locales.map((locale) => locale.code)
}

/**
 * Ensures mpcmsIds on the incoming localized rich text and prepares every
 * locale so Payload can persist the edited language and its siblings together.
 *
 * On update, sibling locale values are filled later by field `beforeChange`
 * hooks from `siblingDocWithLocales`, which Payload already loaded.
 */
export const createEnsureIdsBeforeChangeHook = (
  options: StructureSyncHookOptions,
): CollectionBeforeChangeHook => {
  const { fieldPath } = options

  return async ({ data, req, originalDoc, operation, context }) => {
    const currentLocale = req.locale as string
    req.context = { ...req.context, mpcmsOperationLocale: currentLocale }

    const incomingField = data[fieldPath]
    if (!incomingField || typeof incomingField !== 'object') {
      return data
    }

    const incomingRoot = (incomingField as LexicalRichText).root
    if (!incomingRoot) {
      return data
    }

    const sourceRoot = ensureNodeIds(incomingRoot)
    const dataWithIds = {
      ...data,
      [fieldPath]: { root: sourceRoot },
    }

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
      contentByLocale[currentLocale] = { root: sourceRoot }
      if (currentTitle !== undefined) {
        titleByLocale[currentLocale] = currentTitle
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
