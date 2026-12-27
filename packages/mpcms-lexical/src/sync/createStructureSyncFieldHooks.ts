import type { FieldHook } from 'payload'

import { localeCodes, type StructureSyncHookOptions } from './createStructureSyncHook.js'
import { syncLexicalStructure } from './syncLexicalStructure.js'
import type { LexicalNodeLike, LexicalRichText } from './types.js'

type LocaleMap<T> = Record<string, T | null | undefined>

const operationLocaleOf = (req: { context: Record<string, unknown> }): string | undefined => {
  const locale = req.context.mpcmsOperationLocale
  return typeof locale === 'string' ? locale : undefined
}

const shouldFillSiblingLocales = ({
  req,
  context,
  operation,
}: {
  req: { locale?: unknown; context: Record<string, unknown>; payload: { config: { localization?: unknown } } }
  context?: { mpcmsSkipStructureSync?: unknown }
  operation?: string
}): string | undefined => {
  if (context?.mpcmsSkipStructureSync) return undefined
  if (operation !== 'update') return undefined
  if (req.locale !== 'all') return undefined

  const operationLocale = operationLocaleOf(req)
  if (!operationLocale || operationLocale === 'all') return undefined
  if (localeCodes(req).length === 0) return undefined

  return operationLocale
}

const richTextRoot = (value: unknown): LexicalNodeLike | undefined => {
  if (!value || typeof value !== 'object') return undefined
  return (value as LexicalRichText).root
}

/**
 * Fill sibling rich-text locales from the all-locale document Payload already loaded.
 */
export const createStructureSyncContentFieldHook = (
  options: StructureSyncHookOptions,
): FieldHook => {
  const { fieldPath } = options

  return ({ value, req, siblingDocWithLocales, operation, context }) => {
    const currentLocale = shouldFillSiblingLocales({ req, context, operation })
    if (!currentLocale) return value

    const incomingByLocale = (value || {}) as LocaleMap<LexicalRichText>
    const sourceRoot = richTextRoot(incomingByLocale[currentLocale])
    if (!sourceRoot) return value

    const contentAll = (siblingDocWithLocales?.[fieldPath] || {}) as LocaleMap<LexicalRichText>
    const contentByLocale: Record<string, { root: LexicalNodeLike }> = {}

    for (const locale of localeCodes(req)) {
      if (locale === currentLocale) {
        contentByLocale[locale] = { root: sourceRoot }
        continue
      }

      contentByLocale[locale] = {
        root: syncLexicalStructure(sourceRoot, contentAll[locale]?.root),
      }
    }

    return contentByLocale
  }
}

/**
 * Keep sibling titles from the all-locale document Payload already loaded,
 * and bootstrap a missing sibling title from the locale being edited.
 */
export const createStructureSyncTitleFieldHook = (): FieldHook => {
  return ({ value, req, siblingDocWithLocales, originalDoc, operation, context }) => {
    const currentLocale = shouldFillSiblingLocales({ req, context, operation })
    if (!currentLocale) return value

    const incomingByLocale =
      value && typeof value === 'object' && !Array.isArray(value)
        ? (value as LocaleMap<unknown>)
        : undefined
    const currentTitle =
      incomingByLocale && currentLocale in incomingByLocale
        ? incomingByLocale[currentLocale]
        : value !== undefined
          ? value
          : originalDoc?.title

    const titleAll = (siblingDocWithLocales?.title || {}) as LocaleMap<unknown>
    const titleByLocale: Record<string, unknown> = {}

    for (const locale of localeCodes(req)) {
      if (locale === currentLocale) {
        if (currentTitle !== undefined) {
          titleByLocale[locale] = currentTitle
        } else if (titleAll[locale] !== undefined) {
          titleByLocale[locale] = titleAll[locale]
        }
        continue
      }

      const siblingTitle = titleAll[locale]
      if (siblingTitle !== undefined && siblingTitle !== null) {
        titleByLocale[locale] = siblingTitle
      } else if (currentTitle) {
        titleByLocale[locale] = currentTitle
      }
    }

    return Object.keys(titleByLocale).length > 0 ? titleByLocale : value
  }
}
