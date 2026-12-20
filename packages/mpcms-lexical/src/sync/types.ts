export type LexicalNodeLike = {
  type?: string
  /** @deprecated Legacy top-level id. Stored IDs live in `$.mpcmsId`. */
  mpcmsId?: string
  $?: {
    mpcmsId?: string
    [key: string]: unknown
  }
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
