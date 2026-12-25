import type { CollectionAfterChangeHook, CollectionBeforeChangeHook } from 'payload'

import { ensureNodeIds } from '../ids/ensureNodeIds.js'
import { restoreNodeIds } from '../ids/restoreNodeIds.js'
import { syncLexicalStructure } from './syncLexicalStructure.js'
import type { LexicalNodeLike, LexicalRichText } from './types.js'

export type StructureSyncHookOptions = {
  /** Dot path to the localized richText field, e.g. `content` */
  fieldPath: string
}

/**
 * Ensures mpcmsIds on the incoming localized rich text before save.
 */
export const createEnsureIdsBeforeChangeHook = (
  options: StructureSyncHookOptions,
): CollectionBeforeChangeHook => {
  const { fieldPath } = options

  return async ({ data, originalDoc, req }) => {
    req.context = { ...req.context, mpcmsOperationLocale: req.locale }

    const contextFromData = data[fieldPath] as LexicalRichText | undefined
    if (!contextFromData) {
      return data
    }
    const newRoot = contextFromData.root as LexicalNodeLike

    const contextFromOriginalDoc = originalDoc[fieldPath] as LexicalRichText | undefined
    if (!contextFromOriginalDoc) {
      return data
    }
    const originalRoot = contextFromOriginalDoc.root as LexicalNodeLike

    const restored = restoreNodeIds(newRoot, originalRoot)
    const withIds = ensureNodeIds(restored)

    return {
      ...data,
      [fieldPath]: { root: withIds },
    }
  }
}

/**
 * Build update payload for a sibling locale: synced rich text + bootstrap
 * title when the sibling has no own value yet.
 *
 * Uses `fallbackLocale: false` semantics: callers should pass sibling docs
 * fetched without fallback so empty titles are detectable.
 */
export function buildSiblingSyncData(args: {
  fieldPath: string
  sourceDoc: Record<string, unknown>
  siblingDoc: Record<string, unknown>
  syncedRoot: LexicalNodeLike
}): Record<string, unknown> {
  const { fieldPath, sourceDoc, siblingDoc, syncedRoot } = args

  const data: Record<string, unknown> = {
    [fieldPath]: { root: syncedRoot },
  }

  if (!siblingDoc.title) {
    data.title = sourceDoc.title
  }

  return data
}

/**
 * After a locale is saved, propagate structure to sibling locales.
 */
export const createStructureSyncAfterChangeHook = (
  options: StructureSyncHookOptions,
): CollectionAfterChangeHook => {
  const { fieldPath } = options

  return async ({ doc, req, collection, context }) => {
    if (context.mpcmsSkipStructureSync) return doc

    const localization = req.payload.config.localization as {
      locales: Array<{ code: string }>
    }
    const locales = localization.locales.map((locale) => locale.code)
    const currentLocale = req.context.mpcmsOperationLocale as string
    const sourceRoot = (doc[fieldPath] as LexicalRichText | undefined)?.root as
      | LexicalNodeLike
      | undefined

    if (!sourceRoot) {
      return doc
    }

    for (const locale of locales) {
      if (locale === currentLocale) continue

      try {
        const sibling = await req.payload.findByID({
          collection: collection.slug,
          id: doc.id,
          locale,
          depth: 0,
          overrideAccess: true,
          fallbackLocale: false,
          req,
        })

        const siblingRoot = (sibling[fieldPath] as LexicalRichText | undefined)?.root
        const syncedRoot = syncLexicalStructure(sourceRoot, siblingRoot)
        const data = buildSiblingSyncData({
          fieldPath,
          sourceDoc: doc as Record<string, unknown>,
          siblingDoc: sibling as Record<string, unknown>,
          syncedRoot,
        })

        await req.payload.update({
          collection: collection.slug,
          id: doc.id,
          locale,
          data,
          depth: 0,
          overrideAccess: true,
          fallbackLocale: false,
          context: {
            mpcmsSkipStructureSync: true,
          },
          req,
        })
      } catch (error) {
        req.payload.logger.error({
          msg: `[mpcms] structure sync failed for locale "${locale}"`,
          err: error,
        })
        throw error
      }
    }

    req.locale = currentLocale

    // Sibling writes bump the document updatedAt after this operation's own save.
    // Payload's admin stale-data check compares the save response updatedAt with
    // the database; returning the original doc makes the next edit look like
    // another user modified the document.
    try {
      const refreshed = await req.payload.findByID({
        collection: collection.slug,
        id: doc.id,
        locale: currentLocale,
        depth: 0,
        overrideAccess: true,
        fallbackLocale: false,
        req,
      })

      return {
        ...doc,
        updatedAt: refreshed.updatedAt,
      }
    } catch (error) {
      req.payload.logger.error({
        msg: '[mpcms] failed to refresh document after structure sync',
        err: error,
      })
      return doc
    }
  }
}
