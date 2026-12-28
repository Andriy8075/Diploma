import type { LexicalNodeLike } from '../sync/types.js'

/**
 * Read a stable node id from Lexical node state `$.mpcmsId`.
 */
export function readMpcmsId(node: LexicalNodeLike | undefined): string | undefined {
  const id = node?.$?.mpcmsId
  return typeof id === 'string' ? id : undefined
}

/**
 * Write the id to Lexical node state `$.mpcmsId`.
 */
export function writeMpcmsId(node: LexicalNodeLike, id: string): void {
  if (!node.$) {
    node.$ = {}
  }
  node.$.mpcmsId = id
}
