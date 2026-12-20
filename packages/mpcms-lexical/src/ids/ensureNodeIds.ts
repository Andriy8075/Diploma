import { randomUUID } from 'node:crypto'

import type { LexicalNodeLike } from '../sync/types.js'
import { normalizeNodeIds, readMpcmsId, writeMpcmsId } from './nodeId.js'

const BLOCK_LIKE_TYPES = new Set([
  'paragraph',
  'heading',
  'quote',
  'list',
  'listitem',
  'upload',
  'relationship',
  'block',
  'link',
  'autolink',
  'horizontalrule',
])

function shouldHaveId(node: LexicalNodeLike): boolean {
  if (!node || typeof node !== 'object' || typeof node.type !== 'string') {
    return false
  }
  if (node.type === 'text' || node.type === 'linebreak') {
    return false
  }
  return BLOCK_LIKE_TYPES.has(node.type) || Boolean(node.children) || Boolean(node.fields)
}

/**
 * Walk a Lexical JSON tree and assign stable IDs to block-like nodes.
 * Existing IDs are preserved in `$.mpcmsId`. A legacy top-level `mpcmsId` is moved there.
 */
export function ensureNodeIds(root: LexicalNodeLike | null | undefined): LexicalNodeLike | null {
  const normalized = normalizeNodeIds(root)
  if (!normalized) return null

  const visit = (node: LexicalNodeLike): LexicalNodeLike => {
    const next: LexicalNodeLike = { ...node }

    if (shouldHaveId(next)) {
      const existing = readMpcmsId(next)
      writeMpcmsId(next, existing ?? randomUUID())
    }

    if (Array.isArray(next.children)) {
      next.children = next.children.map((child) => visit(child as LexicalNodeLike))
    }

    return next
  }

  return visit(normalized)
}
