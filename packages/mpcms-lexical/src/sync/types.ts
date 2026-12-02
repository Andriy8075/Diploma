export type LexicalNodeLike = {
  type?: string
  mpcmsId?: string
  children?: LexicalNodeLike[]
  fields?: Record<string, unknown>
  text?: string
  [key: string]: unknown
}

export type StructureSkeletonItem = {
  mpcmsId: string
  type: string
  /** Index path among siblings for nested support later */
  path: number[]
}

export type SyncResult = {
  target: LexicalNodeLike
  added: string[]
  removed: string[]
  reordered: boolean
}
