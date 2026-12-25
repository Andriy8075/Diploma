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
  source: LexicalNodeLike,
  target: LexicalNodeLike | null | undefined,
): LexicalNodeLike {
  const targetDoc: LexicalNodeLike = target
    ? { ...target, children: [...childrenOf(target)] }
    : {
        type: 'root',
        children: [],
        direction: source.direction ?? 'ltr',
        format: source.format ?? '',
        indent: source.indent ?? 0,
        version: source.version ?? 1,
      }

  const targetById = new Map<string, LexicalNodeLike>()
  for (const child of childrenOf(targetDoc)) {
    const id = readMpcmsId(child)
    if (id) targetById.set(id, child)
  }

  targetDoc.children = childrenOf(source).map((sourceChild) => {
    const mpcmsId = readMpcmsId(sourceChild)
    const existing = mpcmsId ? targetById.get(mpcmsId) : undefined
    if (!existing || !mpcmsId) return structuredClone(sourceChild)

    const next = { ...existing }
    writeMpcmsId(next, mpcmsId)
    return next
  })

  return targetDoc
}
