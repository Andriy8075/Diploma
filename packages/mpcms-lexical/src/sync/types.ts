export type LexicalNodeLike = {
  type?: string
  $?: {
    mpcmsId?: string
    [key: string]: unknown
  }
  children?: LexicalNodeLike[]
  [key: string]: unknown
}

export type LexicalRichText = {
  root?: LexicalNodeLike
}
