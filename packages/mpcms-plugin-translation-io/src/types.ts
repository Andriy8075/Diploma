export type TranslationStatus = 'untranslated' | 'outdated' | 'translated'

export type TranslationUnit = {
  collection: string
  docId: string | number
  fieldPath: string
  mpcmsId?: string
  locale: string
  sourceLocale: string
  sourceText: string
  text: string
  status: TranslationStatus
  sourceHash: string
}

export type TranslationExportFile = {
  version: 1
  exportedAt: string
  units: TranslationUnit[]
}
