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
