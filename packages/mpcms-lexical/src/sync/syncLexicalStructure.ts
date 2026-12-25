import { normalizeNodeIds, readMpcmsId, writeMpcmsId } from '../ids/nodeId.js'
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
      const mpcmsId = readMpcmsId(node)
      return {
        mpcmsId,
        type: node.type,
        path: [index],
      } satisfies StructureSkeletonItem
    })
}

function emptyNodeOfType(type: string, mpcmsId: string): LexicalNodeLike {
  const base: LexicalNodeLike = {
    type,
    version: 1,
  }
  writeMpcmsId(base, mpcmsId)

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
  return normalizeNodeIds(structuredClone(node)) ?? structuredClone(node)
}

function stampId(node: LexicalNodeLike, mpcmsId: string): LexicalNodeLike {
  const next = { ...node }
  writeMpcmsId(next, mpcmsId)
  return next
}

/**
 * Apply source locale structure onto a target locale document.
 * Preserves localized content for nodes that already exist (matched by mpcmsId).
 * When the editor stripped IDs, unmatched target nodes of the same type keep
 * their own text instead of being replaced by the edited locale.
 * New nodes are cloned from the source locale (valid Lexical JSON for first sync).
 * Top-level children only in this first version.
 */
export function syncLexicalStructure(
  source: LexicalNodeLike | null | undefined,
  target: LexicalNodeLike | null | undefined,
): SyncResult {
  console.log('syncLexicalStructure')
  console.log('source')
  console.dir(source, { depth: 5 })
  console.log('target')
  console.dir(target, { depth: 5 })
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
    const id = readMpcmsId(child)
    if (id) {
      sourceById.set(id, child)
    }
  }

  const targetChildren = getBlockChildren(targetDoc)
  const byId = new Map<string, LexicalNodeLike>()
  const usedTargets = new Set<LexicalNodeLike>()

  for (const child of targetChildren) {
    const id = readMpcmsId(child)
    if (id) {
      byId.set(id, child)
    }
  }

  const added: string[] = []
  const removed: string[] = []
  const skeletonIds = new Set(skeleton.map((item) => item.mpcmsId))

  for (const child of targetChildren) {
    const id = readMpcmsId(child)
    if (id && !skeletonIds.has(id)) {
      removed.push(id)
    }
  }

  const nextChildren: LexicalNodeLike[] = skeleton.map((item, index) => {
    const existing = byId.get(item.mpcmsId)
    if (existing) {
      usedTargets.add(existing)
      return stampId(existing, item.mpcmsId)
    }

    const sameIndex = targetChildren[index]
    if (
      sameIndex &&
      !usedTargets.has(sameIndex) &&
      sameIndex.type === item.type &&
      !readMpcmsId(sameIndex)
    ) {
      usedTargets.add(sameIndex)
      return stampId(sameIndex, item.mpcmsId)
    }

    added.push(item.mpcmsId)
    const fromSource = sourceById.get(item.mpcmsId)
    return fromSource ? cloneNode(fromSource) : emptyNodeOfType(item.type, item.mpcmsId)
  })

  const beforeIds = targetChildren
    .map((child) => readMpcmsId(child))
    .filter((id): id is string => typeof id === 'string')
  const afterIds = nextChildren
    .map((child) => readMpcmsId(child))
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
    target: normalizeNodeIds(targetDoc) ?? targetDoc,
    added,
    removed,
    reordered,
  }
}
