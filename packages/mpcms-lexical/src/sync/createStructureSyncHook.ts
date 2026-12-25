import type { CollectionAfterChangeHook, CollectionBeforeChangeHook } from 'payload'

import { ensureNodeIds } from '../ids/ensureNodeIds.js'
import { restoreNodeIds } from '../ids/restoreNodeIds.js'
import { syncLexicalStructure } from './syncLexicalStructure.js'
import type { LexicalNodeLike, LexicalRichText } from './types.js'

export type StructureSyncHookOptions = {
  /** Dot path to the localized richText field, e.g. `content` */
  fieldPath: string
}

function richTextRoot(value: unknown): LexicalNodeLike | undefined {
  return (value as LexicalRichText | undefined)?.root
}

/**
 * Ensures mpcmsIds on the incoming localized rich text before save.
 */
export const createEnsureIdsBeforeChangeHook = (
  options: StructureSyncHookOptions,
): CollectionBeforeChangeHook => {
  const { fieldPath } = options

  return async ({ data, originalDoc, req }) => {
    const operationLocale = req.locale
    req.context = { ...req.context, mpcmsOperationLocale: operationLocale }

    const root = richTextRoot(data[fieldPath])
    if (!root) return data

    const restored = restoreNodeIds(root, richTextRoot(originalDoc?.[fieldPath]))
    const withIds = ensureNodeIds(restored)
    if (!withIds) return data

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
  siblingDoc: Record<string, unknown> | null | undefined
  syncedRoot: LexicalNodeLike
}): Record<string, unknown> {
  const { fieldPath, sourceDoc, siblingDoc, syncedRoot } = args

  const data: Record<string, unknown> = {
    [fieldPath]: { root: syncedRoot },
  }

  const sourceTitle = sourceDoc.title
  const siblingTitle = siblingDoc?.title
  if (
    typeof sourceTitle === 'string' &&
    sourceTitle.length > 0 &&
    (siblingTitle == null || siblingTitle === '')
  ) {
    data.title = sourceTitle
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
    if (context?.mpcmsSkipStructureSync) return doc

    const localization = req.payload.config.localization
    if (!localization) return doc

    const locales = localization.locales.map((locale) =>
      typeof locale === 'string' ? locale : locale.code,
    )
    const defaultLocale = localization.defaultLocale
    const capturedLocale = req.context?.mpcmsOperationLocale
    const operationLocale =
      typeof capturedLocale === 'string' && capturedLocale !== 'all' ? capturedLocale : req.locale
    const currentLocale =
      typeof operationLocale === 'string' && operationLocale !== 'all'
        ? operationLocale
        : defaultLocale

    const sourceRoot = richTextRoot(doc?.[fieldPath])
    if (!sourceRoot) return doc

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

        const syncedRoot = syncLexicalStructure(sourceRoot, richTextRoot(sibling?.[fieldPath]))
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
        req.locale = typeof operationLocale === 'string' ? operationLocale : req.locale
      } catch (error) {
        req.payload.logger.error({
          msg: `[mpcms] structure sync failed for locale "${locale}"`,
          err: error,
        })
        throw error
      }
    }

    req.locale = typeof operationLocale === 'string' ? operationLocale : req.locale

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
        updatedAt: refreshed?.updatedAt ?? doc.updatedAt,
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
