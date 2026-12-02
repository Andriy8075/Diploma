import type { CollectionAfterChangeHook, CollectionBeforeChangeHook } from 'payload'

import { ensureNodeIds } from '../ids/ensureNodeIds.js'
import { syncLexicalStructure } from './syncLexicalStructure.js'
import type { LexicalNodeLike } from './types.js'

export type StructureSyncHookOptions = {
  /** Dot path to the localized richText field, e.g. `content` */
  fieldPath: string
  syncSource?: 'edited' | 'primary'
}

function getLexicalRoot(value: unknown): LexicalNodeLike | null {
  if (!value || typeof value !== 'object') return null
  const maybe = value as { root?: LexicalNodeLike }
  return maybe.root ?? (value as LexicalNodeLike)
}

function withRoot(value: unknown, root: LexicalNodeLike): unknown {
  if (value && typeof value === 'object' && 'root' in (value as object)) {
    return { ...(value as object), root }
  }
  return { root }
}

/**
 * Ensures mpcmsIds on the incoming localized rich text before save.
 */
export const createEnsureIdsBeforeChangeHook = (
  options: StructureSyncHookOptions,
): CollectionBeforeChangeHook => {
  const { fieldPath } = options

  return ({ data }) => {
    if (!data || !(fieldPath in data)) return data

    const current = data[fieldPath]
    const root = getLexicalRoot(current)
    if (!root) return data

    const withIds = ensureNodeIds(root)
    if (!withIds) return data

    return {
      ...data,
      [fieldPath]: withRoot(current, withIds),
    }
  }
}

/**
 * After a locale is saved, propagate structure to sibling locales.
 * Full multi-locale fetch/update wiring is completed in E2 against Payload Local API.
 * This export defines the intended hook shape used by the demo collection.
 */
export const createStructureSyncAfterChangeHook = (
  options: StructureSyncHookOptions,
): CollectionAfterChangeHook => {
  const { fieldPath, syncSource = 'edited' } = options

  return async ({ doc, req, collection, context }) => {
    if (context?.mpcmsSkipStructureSync) return doc

    const localization = req.payload.config.localization
    if (!localization || localization === false) return doc

    const locales = localization.locales.map((locale) =>
      typeof locale === 'string' ? locale : locale.code,
    )
    const defaultLocale = localization.defaultLocale
    const currentLocale =
      typeof req.locale === 'string' && req.locale !== 'all' ? req.locale : defaultLocale
    const sourceLocale = syncSource === 'primary' ? defaultLocale : currentLocale

    const sourceDoc =
      sourceLocale === currentLocale
        ? doc
        : await req.payload.findByID({
            collection: collection.slug,
            id: doc.id,
            locale: sourceLocale,
            depth: 0,
            overrideAccess: true,
            req,
          })

    const sourceRoot = getLexicalRoot(sourceDoc?.[fieldPath])
    if (!sourceRoot) return doc

    for (const locale of locales) {
      if (locale === sourceLocale) continue

      const sibling =
        locale === currentLocale
          ? doc
          : await req.payload.findByID({
              collection: collection.slug,
              id: doc.id,
              locale,
              depth: 0,
              overrideAccess: true,
              req,
            })

      const targetRoot = getLexicalRoot(sibling?.[fieldPath])
      const { target } = syncLexicalStructure(sourceRoot, targetRoot)

      await req.payload.update({
        collection: collection.slug,
        id: doc.id,
        locale,
        data: {
          [fieldPath]: withRoot(sibling?.[fieldPath], target),
        },
        depth: 0,
        overrideAccess: true,
        context: {
          mpcmsSkipStructureSync: true,
        },
        req,
      })
    }

    return doc
  }
}
