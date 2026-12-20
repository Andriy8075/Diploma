import type { LexicalNodeLike } from '../sync/types.js'
import { readMpcmsId, writeMpcmsId } from './nodeId.js'

function collectUsedIds(node: LexicalNodeLike | null | undefined, used: Set<string> = new Set()): Set<string> {
  if (!node) return used
  const id = readMpcmsId(node)
  if (id) used.add(id)
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      collectUsedIds(child, used)
    }
  }
  return used
}

function restoreWalk(
  incoming: LexicalNodeLike,
  original: LexicalNodeLike | undefined,
  usedIds: Set<string>,
): void {
  const incomingId = readMpcmsId(incoming)
  if (incomingId) {
    writeMpcmsId(incoming, incomingId)
  }

  const originalId = readMpcmsId(original)
  if (
    original &&
    !incomingId &&
    incoming.type === original.type &&
    originalId &&
    !usedIds.has(originalId)
  ) {
    writeMpcmsId(incoming, originalId)
    usedIds.add(originalId)
  }

  if (!Array.isArray(incoming.children) || !Array.isArray(original?.children)) {
    return
  }

  const limit = Math.min(incoming.children.length, original.children.length)
  for (let index = 0; index < limit; index += 1) {
    restoreWalk(incoming.children[index] as LexicalNodeLike, original.children[index], usedIds)
  }
}

/**
 * Recover node IDs the editor stripped on save.
 * IDs already present on incoming nodes are kept in `$.mpcmsId`. Missing IDs
 * are copied from the previous document at the same path only when that ID is
 * not already used.
 */
export function restoreNodeIds(
  incoming: LexicalNodeLike | null | undefined,
  original: LexicalNodeLike | null | undefined,
): LexicalNodeLike | null {
  if (!incoming) return null
  if (!original) return incoming

  const restored = structuredClone(incoming)
  restoreWalk(restored, original, collectUsedIds(restored))
  return restored
}
