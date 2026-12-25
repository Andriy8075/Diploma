export type LexicalNodeLike = {
  type?: string
  $?: {
    mpcmsId?: string
    [key: string]: unknown
  }
  children?: LexicalNodeLike[]
  fields?: Record<string, unknown>
  text?: string
  [key: string]: unknown
}

export type LexicalRichText = {
  root?: LexicalNodeLike
}
