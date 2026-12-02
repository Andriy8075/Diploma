export type LocaleNode = {
  code: string
  label?: string
  /** Fallback locale(s) when content is missing */
  fallbackLocale?: string | string[]
}

export type LocaleHierarchyConfig = {
  primary: string
  locales: LocaleNode[]
}

/**
 * Resolve fallback chain for a locale (locale → parents → primary), detecting cycles.
 */
export function resolveLocaleChain(
  config: LocaleHierarchyConfig,
  locale: string,
): string[] {
  const byCode = new Map(config.locales.map((l) => [l.code, l]))
  const chain: string[] = []
  const seen = new Set<string>()

  let current: string | undefined = locale

  while (current) {
    if (seen.has(current)) {
      throw new Error(`Locale fallback cycle detected at "${current}"`)
    }
    seen.add(current)
    chain.push(current)

    const node = byCode.get(current)
    if (!node) break

    const fb = node.fallbackLocale
    if (!fb) {
      if (current !== config.primary && !seen.has(config.primary)) {
        chain.push(config.primary)
      }
      break
    }

    current = Array.isArray(fb) ? fb[0] : fb
  }

  return chain
}

/**
 * Convert hierarchy config into Payload `localization.locales` objects.
 */
export function toPayloadLocales(config: LocaleHierarchyConfig): Array<{
  code: string
  label: string
  fallbackLocale?: string | string[]
}> {
  return config.locales.map((locale) => ({
    code: locale.code,
    label: locale.label || locale.code,
    ...(locale.fallbackLocale ? { fallbackLocale: locale.fallbackLocale } : {}),
  }))
}

export function validateLocaleHierarchy(config: LocaleHierarchyConfig): void {
  const codes = new Set(config.locales.map((l) => l.code))
  if (!codes.has(config.primary)) {
    throw new Error(`primary locale "${config.primary}" is not in locales list`)
  }

  for (const locale of config.locales) {
    resolveLocaleChain(config, locale.code)
    const fb = locale.fallbackLocale
    const list = fb == null ? [] : Array.isArray(fb) ? fb : [fb]
    for (const code of list) {
      if (!codes.has(code)) {
        throw new Error(`fallback locale "${code}" for "${locale.code}" is unknown`)
      }
    }
  }
}
