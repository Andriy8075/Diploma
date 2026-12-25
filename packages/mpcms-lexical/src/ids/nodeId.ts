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

/**
 * Read a stable node id from Lexical node state `$.mpcmsId`.
 */
export function readMpcmsId(node: LexicalNodeLike | undefined): string | undefined {
  if (!node) return undefined
  const id = stateBag(node)?.mpcmsId
  return typeof id === 'string' && id.length > 0 ? id : undefined
}

/**
 * Persist the id only as Lexical node state `$.mpcmsId`.
 */
export function writeMpcmsId(node: LexicalNodeLike, id: string): void {
  node.$ = { ...(stateBag(node) ?? {}), mpcmsId: id }
}
