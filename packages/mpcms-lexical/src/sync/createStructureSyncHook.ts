import type { CollectionAfterChangeHook, CollectionBeforeChangeHook } from 'payload'

import { ensureNodeIds } from '../ids/ensureNodeIds.js'
import { treeHasMpcmsIds } from '../ids/nodeId.js'
import { restoreNodeIds } from '../ids/restoreNodeIds.js'
import { syncLexicalStructure } from './syncLexicalStructure.js'
import type { LexicalNodeLike } from './types.js'

export type StructureSyncHookOptions = {
  /** Dot path to the localized richText field, e.g. `content` */
  fieldPath: string
  syncSource?: 'edited' | 'primary'
  /**
   * Localized scalar fields that must be present on sibling locales when
   * structure is first propagated (Payload validates `required` per locale).
   * Defaults to `['title']`.
   */
  bootstrapLocalizedFields?: string[]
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

async function findIdSourceRoot(args: {
  collectionSlug: string
  fieldPath: string
  id: number | string
  req: Parameters<CollectionBeforeChangeHook>[0]['req']
}): Promise<LexicalNodeLike | null> {
  const { collectionSlug, fieldPath, id, req } = args
  const localization = req.payload.config.localization
  if (!localization) return null

  const locales = localization.locales.map((locale) =>
    typeof locale === 'string' ? locale : locale.code,
  )

  for (const locale of locales) {
    try {
      const sibling = await req.payload.findByID({
        collection: collectionSlug,
        id,
        locale,
        depth: 0,
        overrideAccess: true,
        fallbackLocale: false,
      })
      const root = getLexicalRoot(sibling?.[fieldPath])
      if (root && treeHasMpcmsIds(root)) return root
    } catch {
      // A locale may not be readable yet; keep looking.
    }
  }

  return null
}

/**
 * Ensures mpcmsIds on the incoming localized rich text before save.
 */
export const createEnsureIdsBeforeChangeHook = (
  options: StructureSyncHookOptions,
): CollectionBeforeChangeHook => {
  const { fieldPath } = options

  return async ({ data, originalDoc, req, collection }) => {
    if (!data || !(fieldPath in data)) return data
    // Nested local API calls can rewrite req.locale. Capture the locale of this save
    // before any lookup so field hooks still write the locale the editor submitted.
    const operationLocale = req.locale
    req.context = { ...(req.context ?? {}), mpcmsOperationLocale: operationLocale }

    const current = data[fieldPath]
    const root = getLexicalRoot(current)
    if (!root) return data

    let previousRoot = getLexicalRoot(originalDoc?.[fieldPath])
    if ((!previousRoot || !treeHasMpcmsIds(previousRoot)) && originalDoc?.id != null) {
      previousRoot = (await findIdSourceRoot({
        collectionSlug: collection.slug,
        fieldPath,
        id: originalDoc.id,
        req,
      })) ?? previousRoot
    }

    const restored = restoreNodeIds(root, previousRoot) ?? root
    const withIds = ensureNodeIds(restored)
    req.locale = operationLocale
    if (!withIds) return data

    return {
      ...data,
      [fieldPath]: withRoot(current, withIds),
    }
  }
}

/**
 * Build update payload for a sibling locale: synced rich text + bootstrap
 * required localized scalars when the sibling has no own value yet.
 *
 * Uses `fallbackLocale: false` semantics: callers should pass sibling docs
 * fetched without fallback so empty titles are detectable.
 */
export function buildSiblingSyncData(args: {
  fieldPath: string
  sourceDoc: Record<string, unknown>
  siblingDoc: Record<string, unknown> | null | undefined
  syncedRoot: LexicalNodeLike
  bootstrapLocalizedFields?: string[]
}): Record<string, unknown> {
  const {
    fieldPath,
    sourceDoc,
    siblingDoc,
    syncedRoot,
    bootstrapLocalizedFields = ['title'],
  } = args

  const data: Record<string, unknown> = {
    [fieldPath]: withRoot(siblingDoc?.[fieldPath], syncedRoot),
  }

  for (const key of bootstrapLocalizedFields) {
    if (key === fieldPath) continue
    const sourceVal = sourceDoc[key]
    const siblingVal = siblingDoc?.[key]
    if (typeof sourceVal === 'string' && sourceVal.length > 0 && isEmptyScalar(siblingVal)) {
      data[key] = sourceVal
    }
  }

  return data
}

/**
 * After a locale is saved, propagate structure to sibling locales.
 */
export const createStructureSyncAfterChangeHook = (
  options: StructureSyncHookOptions,
): CollectionAfterChangeHook => {
  const {
    fieldPath,
    syncSource = 'edited',
    bootstrapLocalizedFields = ['title'],
  } = options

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
            fallbackLocale: false,
            req,
          })

    const sourceRoot = getLexicalRoot(sourceDoc?.[fieldPath])
    if (!sourceRoot) return doc

    for (const locale of locales) {
      if (locale === sourceLocale) continue

      try {
        const sibling =
          locale === currentLocale
            ? doc
            : await req.payload.findByID({
                collection: collection.slug,
                id: doc.id,
                locale,
                depth: 0,
                overrideAccess: true,
                fallbackLocale: false,
                req,
              })

        const targetRoot = getLexicalRoot(sibling?.[fieldPath])
        const { target } = syncLexicalStructure(sourceRoot, targetRoot)

        const data = buildSiblingSyncData({
          fieldPath,
          sourceDoc: sourceDoc as Record<string, unknown>,
          siblingDoc: sibling as Record<string, unknown>,
          syncedRoot: target,
          bootstrapLocalizedFields,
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

      const nextDoc = {
        ...doc,
        updatedAt: refreshed?.updatedAt ?? doc.updatedAt,
      }

      if (currentLocale !== sourceLocale && refreshed) {
        if (refreshed[fieldPath] != null) {
          nextDoc[fieldPath] = refreshed[fieldPath]
        }
        for (const key of bootstrapLocalizedFields) {
          if (key !== fieldPath && key in refreshed) {
            nextDoc[key] = refreshed[key]
          }
        }
      }

      return nextDoc
    } catch (error) {
      req.payload.logger.error({
        msg: '[mpcms] failed to refresh document after structure sync',
        err: error,
      })
      return doc
    }
  }
}
