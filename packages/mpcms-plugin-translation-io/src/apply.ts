import type { Payload, PayloadRequest } from 'payload'

import type { TranslationUnit } from './types.js'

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

function setTextOnNode(node: LexicalNode, text: string): void {
  if (typeof node.text === 'string') {
    node.text = text
    return
  }
  if (Array.isArray(node.children) && node.children.length > 0) {
    // Replace first text leaf; keep structure
    const textLeaf = node.children.find((c) => c.type === 'text')
    if (textLeaf) {
      textLeaf.text = text
      return
    }
    node.children = [{ type: 'text', text, version: 1 }]
    return
  }
  node.children = [{ type: 'text', text, version: 1 }]
}

function applyToLexical(root: LexicalNode, mpcmsId: string, text: string): boolean {
  if (readNodeId(root) === mpcmsId) {
    setTextOnNode(root, text)
    return true
  }
  if (!Array.isArray(root.children)) return false
  for (const child of root.children) {
    if (applyToLexical(child, mpcmsId, text)) return true
  }
  return false
}

export async function applyTranslationUnits(
  payload: Payload,
  units: TranslationUnit[],
  req?: PayloadRequest,
): Promise<number> {
  let updated = 0

  // Group by collection + doc + locale
  const groups = new Map<string, TranslationUnit[]>()
  for (const unit of units) {
    if (unit.locale === unit.sourceLocale) continue
    const key = `${unit.collection}:${unit.docId}:${unit.locale}`
    const list = groups.get(key) || []
    list.push(unit)
    groups.set(key, list)
  }

  for (const [key, group] of groups) {
    const [collection, docId, locale] = key.split(':')
    const doc = await payload.findByID({
      collection,
      id: docId,
      locale,
      depth: 0,
      overrideAccess: true,
      req,
    })

    const data: Record<string, unknown> = {}

    for (const unit of group) {
      if (unit.mpcmsId) {
        const current = doc[unit.fieldPath]
        if (current && typeof current === 'object' && 'root' in current) {
          const clone = structuredClone(current) as { root: LexicalNode }
          if (applyToLexical(clone.root, unit.mpcmsId, unit.text)) {
            data[unit.fieldPath] = clone
          }
        }
      } else if (typeof doc[unit.fieldPath] === 'string' || doc[unit.fieldPath] == null) {
        data[unit.fieldPath] = unit.text
      }
    }

    if (Object.keys(data).length === 0) continue

    await payload.update({
      collection,
      id: docId,
      locale,
      data,
      depth: 0,
      overrideAccess: true,
      req,
    })
    updated += 1
  }

  return updated
}
