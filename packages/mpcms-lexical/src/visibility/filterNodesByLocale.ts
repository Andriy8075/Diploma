import { isNodeVisibleInLocale, type LocaleVisibility } from './isNodeVisibleInLocale.js'

type NodeWithVisibility = {
  type?: string
  localeVisibility?: LocaleVisibility
  children?: NodeWithVisibility[]
  [key: string]: unknown
}

/**
 * Deep-filter a Lexical tree, dropping nodes not visible for `locale`.
 */
export function filterNodesByLocale<T extends NodeWithVisibility>(
  node: T,
  locale: string,
): T | null {
  if (!isNodeVisibleInLocale(node.localeVisibility, locale)) {
    return null
  }

  if (!Array.isArray(node.children)) {
    return node
  }

  const children = node.children
    .map((child) => filterNodesByLocale(child, locale))
    .filter((child): child is NodeWithVisibility => child !== null)

  return {
    ...node,
    children,
  }
}
