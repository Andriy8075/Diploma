import { describe, expect, it } from 'vitest'

import {
  resolveLocaleChain,
  validateLocaleHierarchy,
  type LocaleHierarchyConfig,
} from '../index.js'

const config: LocaleHierarchyConfig = {
  primary: 'uk',
  locales: [
    { code: 'uk', label: 'Ukrainian' },
    { code: 'en', label: 'English', fallbackLocale: 'uk' },
    { code: 'de', label: 'German', fallbackLocale: 'en' },
  ],
}

describe('resolveLocaleChain', () => {
  it('returns de → en → uk', () => {
    expect(resolveLocaleChain(config, 'de')).toEqual(['de', 'en', 'uk'])
  })
})

describe('validateLocaleHierarchy', () => {
  it('accepts a valid config', () => {
    expect(() => validateLocaleHierarchy(config)).not.toThrow()
  })

  it('rejects unknown primary', () => {
    expect(() =>
      validateLocaleHierarchy({
        primary: 'fr',
        locales: [{ code: 'uk' }],
      }),
    ).toThrow(/primary locale/)
  })

  it('rejects unknown fallback locale', () => {
    expect(() =>
      validateLocaleHierarchy({
        primary: 'uk',
        locales: [
          { code: 'uk' },
          { code: 'en', fallbackLocale: 'fr' },
        ],
      }),
    ).toThrow(/fallback locale/)
  })

  it('detects fallback cycles', () => {
    expect(() =>
      validateLocaleHierarchy({
        primary: 'uk',
        locales: [
          { code: 'uk', fallbackLocale: 'en' },
          { code: 'en', fallbackLocale: 'uk' },
        ],
      }),
    ).toThrow(/cycle/)
  })
})

describe('toPayloadLocales', () => {
  it('maps hierarchy into Payload locale objects', async () => {
    const { toPayloadLocales } = await import('../index.js')
    expect(toPayloadLocales(config)).toEqual([
      { code: 'uk', label: 'Ukrainian' },
      { code: 'en', label: 'English', fallbackLocale: 'uk' },
      { code: 'de', label: 'German', fallbackLocale: 'en' },
    ])
  })
})
