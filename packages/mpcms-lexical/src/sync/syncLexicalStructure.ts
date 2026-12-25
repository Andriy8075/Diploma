import { readMpcmsId, writeMpcmsId } from '../ids/nodeId.js'
import type { LexicalNodeLike } from './types.js'

function childrenOf(doc: LexicalNodeLike): LexicalNodeLike[] {
  return Array.isArray(doc.children) ? doc.children : []
}

/**
 * Apply source locale structure onto a target locale document.
 * Preserves localized content for nodes that already exist (matched by mpcmsId).
 * New nodes are cloned from the source locale.
 */
export function syncLexicalStructure(
  source: LexicalNodeLike | null | undefined,
  target: LexicalNodeLike | null | undefined,
): LexicalNodeLike {
  const sourceDoc = source ?? { type: 'root', children: [], version: 1 }
  const targetDoc: LexicalNodeLike = target
    ? { ...target, children: [...childrenOf(target)] }
    : {
        type: 'root',
        children: [],
        direction: sourceDoc.direction ?? 'ltr',
        format: sourceDoc.format ?? '',
        indent: sourceDoc.indent ?? 0,
        version: sourceDoc.version ?? 1,
      }

  const targetById = new Map<string, LexicalNodeLike>()
  for (const child of childrenOf(targetDoc)) {
    const id = readMpcmsId(child)
    if (id) targetById.set(id, child)
  }

  targetDoc.children = childrenOf(sourceDoc).map((sourceChild) => {
    const mpcmsId = readMpcmsId(sourceChild)
    const existing = mpcmsId ? targetById.get(mpcmsId) : undefined
    if (!existing || !mpcmsId) return structuredClone(sourceChild)

    const next = { ...existing }
    writeMpcmsId(next, mpcmsId)
    return next
  })

  return targetDoc
}
