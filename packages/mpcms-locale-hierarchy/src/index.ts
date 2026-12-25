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
