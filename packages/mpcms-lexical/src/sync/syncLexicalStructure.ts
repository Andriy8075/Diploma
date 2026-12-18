import type { LexicalNodeLike, StructureSkeletonItem, SyncResult } from './types.js'

function isRoot(node: LexicalNodeLike): boolean {
  return node.type === 'root' || Array.isArray(node.children)
}

function getBlockChildren(doc: LexicalNodeLike): LexicalNodeLike[] {
  if (!isRoot(doc)) return []
  return Array.isArray(doc.children) ? [...doc.children] : []
}

/**
 * Build an ordered skeleton of top-level block nodes that have mpcmsId.
 */
export function buildStructureSkeleton(doc: LexicalNodeLike | null | undefined): StructureSkeletonItem[] {
  if (!doc) return []

  return getBlockChildren(doc)
    .map((node, index) => {
      if (typeof node.mpcmsId !== 'string' || typeof node.type !== 'string') {
        return null
      }
      return {
        mpcmsId: node.mpcmsId,
        type: node.type,
        path: [index],
      } satisfies StructureSkeletonItem
    })
    .filter((item): item is StructureSkeletonItem => item !== null)
}

function emptyNodeOfType(type: string, mpcmsId: string): LexicalNodeLike {
  const base: LexicalNodeLike = {
    type,
    mpcmsId,
    version: 1,
  }

  // Minimal placeholders so Lexical/Payload can still serialize the node.
  if (type === 'paragraph' || type === 'quote' || type === 'heading' || type === 'listitem') {
    base.children = [{ type: 'text', text: '', version: 1 }]
  }
  if (type === 'list') {
    base.listType = 'bullet'
    base.children = []
  }
  if (type === 'heading') {
    base.tag = 'h2'
  }

  return base
}

function cloneNode(node: LexicalNodeLike): LexicalNodeLike {
  return structuredClone(node)
}

/**
 * Apply source locale structure onto a target locale document.
 * Preserves localized content for nodes that already exist (matched by mpcmsId).
 * New nodes are cloned from the source locale (valid Lexical JSON for first sync).
 * Top-level children only in this first version.
 */
export function syncLexicalStructure(
  source: LexicalNodeLike | null | undefined,
  target: LexicalNodeLike | null | undefined,
): SyncResult {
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

  const skeleton = buildStructureSkeleton(sourceDoc)
  const sourceChildren = getBlockChildren(sourceDoc)
  const sourceById = new Map<string, LexicalNodeLike>()
  for (const child of sourceChildren) {
    if (typeof child.mpcmsId === 'string') {
      sourceById.set(child.mpcmsId, child)
    }
  }

  const targetChildren = getBlockChildren(targetDoc)
  const byId = new Map<string, LexicalNodeLike>()

  for (const child of targetChildren) {
    if (typeof child.mpcmsId === 'string') {
      byId.set(child.mpcmsId, child)
    }
  }

  const added: string[] = []
  const removed: string[] = []
  const skeletonIds = new Set(skeleton.map((item) => item.mpcmsId))

  for (const child of targetChildren) {
    if (typeof child.mpcmsId === 'string' && !skeletonIds.has(child.mpcmsId)) {
      removed.push(child.mpcmsId)
    }
  }

  const nextChildren: LexicalNodeLike[] = skeleton.map((item) => {
    const existing = byId.get(item.mpcmsId)
    if (existing) {
      return existing
    }
    added.push(item.mpcmsId)
    const fromSource = sourceById.get(item.mpcmsId)
    return fromSource ? cloneNode(fromSource) : emptyNodeOfType(item.type, item.mpcmsId)
  })

  const beforeIds = targetChildren
    .map((child) => child.mpcmsId)
    .filter((id): id is string => typeof id === 'string')
  const afterIds = nextChildren
    .map((child) => child.mpcmsId)
    .filter((id): id is string => typeof id === 'string')

  const reordered =
    beforeIds.length === afterIds.length &&
    beforeIds.some((id, index) => id !== afterIds[index]) &&
    added.length === 0 &&
    removed.length === 0
      ? true
      : beforeIds.join('|') !== afterIds.join('|') && added.length === 0 && removed.length === 0

  targetDoc.children = nextChildren

  return {
    target: targetDoc,
    added,
    removed,
    reordered,
  }
}
