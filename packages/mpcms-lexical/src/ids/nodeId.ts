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
 * Read a stable node id from Lexical node state.
 * A top-level `mpcmsId` is accepted only as legacy input and is not written back.
 */
export function readMpcmsId(node: LexicalNodeLike | null | undefined): string | undefined {
  if (!node) return undefined
  const nested = asId(stateBag(node)?.mpcmsId)
  if (nested) return nested
  return asId(node.mpcmsId)
}

/**
 * Persist the id only as Lexical node state `$.mpcmsId`.
 * The admin editor keeps unused node state and drops a top-level `mpcmsId`.
 */
export function writeMpcmsId(node: LexicalNodeLike, id: string): void {
  const previous = stateBag(node) ?? {}
  node.$ = { ...previous, mpcmsId: id }
  delete node.mpcmsId
}

/**
 * Move every node id into `$.mpcmsId` and remove the top-level field.
 * Nodes without an id are left unchanged, apart from dropping an empty top-level field.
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

export function treeHasMpcmsIds(node: LexicalNodeLike | null | undefined): boolean {
  if (!node) return false
  if (readMpcmsId(node)) return true
  if (!Array.isArray(node.children)) return false
  return node.children.some((child) => treeHasMpcmsIds(child))
}
