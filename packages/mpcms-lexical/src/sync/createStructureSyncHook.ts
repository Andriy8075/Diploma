import type { CollectionAfterChangeHook, CollectionBeforeChangeHook } from 'payload'

import { ensureNodeIds } from '../ids/ensureNodeIds.js'
import { restoreNodeIds } from '../ids/restoreNodeIds.js'
import { syncLexicalStructure } from './syncLexicalStructure.js'
import type { LexicalNodeLike } from './types.js'

export type StructureSyncHookOptions = {
  /** Dot path to the localized richText field, e.g. `content` */
  fieldPath: string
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

function isEmptyScalar(value: unknown): boolean {
  return value == null || value === ''
}

/**
 * Ensures mpcmsIds on the incoming localized rich text before save.
 */
export const createEnsureIdsBeforeChangeHook = (
  options: StructureSyncHookOptions,
): CollectionBeforeChangeHook => {
  const { fieldPath } = options

  return async ({ data, originalDoc, req }) => {
    // Sibling locale writes later rewrite req.locale. Capture the locale of this
    // save so the after-change hook still knows which locale the editor submitted.
    const operationLocale = req.locale
    req.context = { ...req.context, mpcmsOperationLocale: operationLocale }

    const current = data[fieldPath]
    const root = getLexicalRoot(current)
    if (!root) return data

    const previousRoot = getLexicalRoot(originalDoc?.[fieldPath])
    const restored = restoreNodeIds(root, previousRoot) as LexicalNodeLike
    const withIds = ensureNodeIds(restored) as LexicalNodeLike

    return {
      ...data,
      [fieldPath]: withRoot(current, withIds),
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
    [fieldPath]: withRoot(siblingDoc?.[fieldPath], syncedRoot),
  }

  const sourceTitle = sourceDoc.title
  if (typeof sourceTitle === 'string' && sourceTitle.length > 0 && isEmptyScalar(siblingDoc?.title)) {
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
    const requestLocale =
      typeof capturedLocale === 'string' && capturedLocale !== 'all'
        ? capturedLocale
        : req.locale
    const currentLocale =
      typeof requestLocale === 'string' && requestLocale !== 'all' ? requestLocale : defaultLocale

    const sourceRoot = getLexicalRoot(doc?.[fieldPath])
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

        const syncedRoot = syncLexicalStructure(sourceRoot, getLexicalRoot(sibling?.[fieldPath]))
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
        req.locale = typeof requestLocale === 'string' ? requestLocale : req.locale
      } catch (error) {
        req.payload.logger.error({
          msg: `[mpcms] structure sync failed for locale "${locale}"`,
          err: error,
        })
        throw error
      }
    }

    req.locale = typeof requestLocale === 'string' ? requestLocale : req.locale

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
