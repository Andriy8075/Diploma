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
})
