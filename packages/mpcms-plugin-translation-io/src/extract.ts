import { hashText } from './hash.js'
import type { TranslationStatus, TranslationUnit } from './types.js'

type LexicalNode = {
  type?: string
  mpcmsId?: string
  $?: { mpcmsId?: unknown }
  text?: string
  children?: LexicalNode[]
  [key: string]: unknown
}

function readNodeId(node: LexicalNode): string | undefined {
  const nested = node.$?.mpcmsId
  if (typeof nested === 'string' && nested.length > 0) return nested
  if (typeof node.mpcmsId === 'string' && node.mpcmsId.length > 0) return node.mpcmsId
  return undefined
}

function collectText(node: LexicalNode): string {
  if (typeof node.text === 'string') return node.text
  if (!Array.isArray(node.children)) return ''
  return node.children.map(collectText).join('')
}

function walkLexical(
  node: LexicalNode,
  fieldPath: string,
  emit: (mpcmsId: string | undefined, text: string, path: string) => void,
): void {
  const text = collectText(node).trim()
  const mpcmsId = readNodeId(node)
  if (mpcmsId && text) {
    emit(mpcmsId, text, `${fieldPath}#${mpcmsId}`)
  }

  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      walkLexical(child, fieldPath, emit)
    }
  }
}

function statusFor(sourceText: string, text: string, sourceHash: string): TranslationStatus {
  if (!text) return 'untranslated'
  if (hashText(sourceText) !== sourceHash && text === sourceText) return 'outdated'
  if (text === sourceText) return 'untranslated'
  return 'translated'
}

export function extractTranslatableUnits(args: {
  collection: string
  doc: Record<string, unknown> & { id: string | number }
  primaryLocale: string
  targetLocales?: string[]
}): TranslationUnit[] {
  const { collection, doc, primaryLocale, targetLocales } = args
  const units: TranslationUnit[] = []

  for (const [key, value] of Object.entries(doc)) {
    if (key === 'id' || key === 'createdAt' || key === 'updatedAt') continue

    // Plain string field (already resolved for one locale by Local API)
    if (typeof value === 'string' && value.trim()) {
      const sourceHash = hashText(value)
      const locales = targetLocales?.length ? targetLocales : [primaryLocale]
      for (const locale of locales) {
        units.push({
          collection,
          docId: doc.id,
          fieldPath: key,
          locale,
          sourceLocale: primaryLocale,
          sourceText: value,
          text: locale === primaryLocale ? value : '',
          sourceHash,
          status: locale === primaryLocale ? 'translated' : 'untranslated',
        })
      }
      continue
    }

    // Lexical rich text shape { root: ... }
    if (value && typeof value === 'object' && 'root' in (value as object)) {
      const root = (value as { root: LexicalNode }).root
      walkLexical(root, key, (mpcmsId, text) => {
        const sourceHash = hashText(text)
        const locales = targetLocales?.length ? targetLocales : [primaryLocale]
        for (const locale of locales) {
          units.push({
            collection,
            docId: doc.id,
            fieldPath: key,
            mpcmsId,
            locale,
            sourceLocale: primaryLocale,
            sourceText: text,
            text: locale === primaryLocale ? text : '',
            sourceHash,
            status: statusFor(text, locale === primaryLocale ? text : '', sourceHash),
          })
        }
      })
    }
  }

  return units
}
