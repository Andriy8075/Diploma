import { randomUUID } from 'node:crypto'

import type { LexicalNodeLike } from '../sync/types.js'
import { readMpcmsId, writeMpcmsId } from './nodeId.js'

const BLOCK_LIKE_TYPES = new Set([
  'paragraph',
  'heading',
  'quote',
  'list',
  'listitem',
  'upload',
  'relationship',
  'link',
  'autolink',
  'horizontalrule',
])

function shouldHaveId(node: LexicalNodeLike): boolean {
  if (node.type === 'text' || node.type === 'linebreak') {
    return false
  }
  return node.type === 'root' || BLOCK_LIKE_TYPES.has(node.type as string)
}

/**
 * Walk a Lexical JSON tree and assign stable IDs to block-like nodes in place.
 * Existing IDs are preserved in `$.mpcmsId`.
 */
export function ensureNodeIds(root: LexicalNodeLike): LexicalNodeLike {
  if (shouldHaveId(root)) {
    writeMpcmsId(root, readMpcmsId(root) ?? randomUUID())
  }

  if (Array.isArray(root.children)) {
    for (const child of root.children) {
      ensureNodeIds(child)
    }
  }

  return root
}
