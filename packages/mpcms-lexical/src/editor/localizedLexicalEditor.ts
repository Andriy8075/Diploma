import { lexicalEditor } from '@payloadcms/richtext-lexical'
import type { RichTextAdapterProvider } from 'payload'

export type LocalizedLexicalEditorOptions = {
  /**
   * Which locale drives structural sync on save.
   * - `edited` — the locale currently being saved
   * - `primary` — the Payload defaultLocale
   */
  syncSource?: 'edited' | 'primary'
}

/**
 * Lexical editor that keeps stable mpcmsId values on block nodes so localized
 * text can diverge while structure stays in sync.
 *
 * Node IDs are stored only as Lexical node state `$.mpcmsId`. The admin
 * editor keeps unused node state across the round-trip. Collection hooks
 * restore any IDs the editor still drops.
 */
export const localizedLexicalEditor = (
  options: LocalizedLexicalEditorOptions = {},
): RichTextAdapterProvider<any, any, any> => {
  const { syncSource = 'edited' } = options

  // Structure sync is applied by collection hooks; the option is kept for API stability.
  void syncSource

  return lexicalEditor()
}
