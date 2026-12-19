import type { LexicalNodeLike } from '../sync/types.js'

type NodeStateBag = {
  mpcmsId?: unknown
  [key: string]: unknown
}

function stateBag(node: LexicalNodeLike): NodeStateBag | null {
  const value = node.$
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as NodeStateBag
}

/** Read a stable node id from the top-level field or Lexical node state. */
export function readMpcmsId(node: LexicalNodeLike | null | undefined): string | undefined {
  if (!node) return undefined
  if (typeof node.mpcmsId === 'string' && node.mpcmsId.length > 0) {
    return node.mpcmsId
  }
  const nested = stateBag(node)?.mpcmsId
  if (typeof nested === 'string' && nested.length > 0) {
    return nested
  }
  return undefined
}

/**
 * Persist the id both as `mpcmsId` (used by structure sync) and as Lexical
 * node state `$`.mpcmsId`. Lexical drops unknown top-level fields on load,
 * but unused node state round-trips through the admin editor.
 */
export function writeMpcmsId(node: LexicalNodeLike, id: string): void {
  node.mpcmsId = id
  const previous = stateBag(node) ?? {}
  node.$ = { ...previous, mpcmsId: id }
}

export function treeHasMpcmsIds(node: LexicalNodeLike | null | undefined): boolean {
  if (!node) return false
  if (readMpcmsId(node)) return true
  if (!Array.isArray(node.children)) return false
  return node.children.some((child) => treeHasMpcmsIds(child))
}
