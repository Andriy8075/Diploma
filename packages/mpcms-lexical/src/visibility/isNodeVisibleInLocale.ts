export type LocaleVisibility = {
  mode: 'all' | 'include' | 'exclude'
  locales?: string[]
}

/**
 * Decide whether a node should render for a given locale.
 */
export function isNodeVisibleInLocale(
  visibility: LocaleVisibility | undefined,
  locale: string,
): boolean {
  if (!visibility || visibility.mode === 'all') {
    return true
  }

  const list = visibility.locales ?? []

  if (visibility.mode === 'include') {
    return list.includes(locale)
  }

  if (visibility.mode === 'exclude') {
    return !list.includes(locale)
  }

  return true
}
