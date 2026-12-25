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

function asId(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

/**
 * Read a stable node id from Lexical node state `$.mpcmsId`.
 */
export function readMpcmsId(node: LexicalNodeLike | null | undefined): string | undefined {
  if (!node) return undefined
  return asId(stateBag(node)?.mpcmsId)
}

/**
 * Persist the id only as Lexical node state `$.mpcmsId`.
 */
export function writeMpcmsId(node: LexicalNodeLike, id: string): void {
  const previous = stateBag(node) ?? {}
  node.$ = { ...previous, mpcmsId: id }
  delete node.mpcmsId
}

/**
 * Keep every node id in `$.mpcmsId` and drop a parent-level `mpcmsId` if present.
 */
export function normalizeNodeIds<T extends LexicalNodeLike>(
  node: T | null | undefined,
): T | null {
  if (!node) return null

  const visit = (current: LexicalNodeLike): LexicalNodeLike => {
    const next: LexicalNodeLike = { ...current }
    const id = readMpcmsId(next)
    if (id) {
      writeMpcmsId(next, id)
    } else if ('mpcmsId' in next) {
      delete next.mpcmsId
    }

    if (Array.isArray(next.children)) {
      next.children = next.children.map((child) => visit(child as LexicalNodeLike))
    }

    return next
  }

  return visit(node) as T
}
