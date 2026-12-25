import { describe, expect, it } from 'vitest'

import { toPayloadLocales, type LocaleHierarchyConfig } from '../index.js'

const config: LocaleHierarchyConfig = {
  primary: 'uk',
  locales: [
    { code: 'uk', label: 'Ukrainian' },
    { code: 'en', label: 'English', fallbackLocale: 'uk' },
    { code: 'de', label: 'German', fallbackLocale: 'en' },
  ],
}

describe('toPayloadLocales', () => {
  it('maps hierarchy into Payload locale objects', () => {
    expect(toPayloadLocales(config)).toEqual([
      { code: 'uk', label: 'Ukrainian' },
      { code: 'en', label: 'English', fallbackLocale: 'uk' },
      { code: 'de', label: 'German', fallbackLocale: 'en' },
    ])
  })
})
