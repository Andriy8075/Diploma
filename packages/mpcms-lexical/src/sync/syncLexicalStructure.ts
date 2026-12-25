import { normalizeNodeIds, readMpcmsId, writeMpcmsId } from '../ids/nodeId.js'
import type { LexicalNodeLike } from './types.js'

function getBlockChildren(doc: LexicalNodeLike): LexicalNodeLike[] {
  return Array.isArray(doc.children) ? doc.children : []
}

function mpcmsIdOf(node: LexicalNodeLike): string {
  return readMpcmsId(node) as string
}

function cloneNode(node: LexicalNodeLike): LexicalNodeLike {
  return normalizeNodeIds(structuredClone(node)) as LexicalNodeLike
}

function stampId(node: LexicalNodeLike, mpcmsId: string): LexicalNodeLike {
  const next = { ...node }
  writeMpcmsId(next, mpcmsId)
  return next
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
    ? { ...target, children: Array.isArray(target.children) ? [...target.children] : [] }
    : {
        type: 'root',
        children: [],
        direction: sourceDoc.direction ?? 'ltr',
        format: sourceDoc.format ?? '',
        indent: sourceDoc.indent ?? 0,
        version: sourceDoc.version ?? 1,
      }

  const sourceChildren = getBlockChildren(sourceDoc)
  const targetById = new Map<string, LexicalNodeLike>()
  for (const child of getBlockChildren(targetDoc)) {
    targetById.set(mpcmsIdOf(child), child)
  }

  targetDoc.children = sourceChildren.map((sourceChild) => {
    const mpcmsId = mpcmsIdOf(sourceChild)
    const existing = targetById.get(mpcmsId)
    return existing ? stampId(existing, mpcmsId) : cloneNode(sourceChild)
  })

  return normalizeNodeIds(targetDoc) as LexicalNodeLike
}
