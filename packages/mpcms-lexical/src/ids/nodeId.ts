import type { LexicalNodeLike } from '../sync/types.js'

/**
 * Read a stable node id from Lexical node state `$.mpcmsId`.
 */
export function readMpcmsId(node: LexicalNodeLike | undefined): string | undefined {
  const id = node?.$?.mpcmsId
  return typeof id === 'string' ? id : undefined
}

/**
 * Persist the id only as Lexical node state `$.mpcmsId`.
 */
export function writeMpcmsId(node: LexicalNodeLike, id: string): void {
  node.$ = { ...(node.$ ?? {}), mpcmsId: id }
}
