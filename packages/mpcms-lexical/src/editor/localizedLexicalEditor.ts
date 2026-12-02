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
 * Thin wrapper around Payload's lexicalEditor.
 * E1+ will inject Features for mpcmsId assignment and structure sync hooks.
 */
export const localizedLexicalEditor = (
  options: LocalizedLexicalEditorOptions = {},
): RichTextAdapterProvider<any, any, any> => {
  const { syncSource = 'edited' } = options

  // Placeholder: options reserved for Feature wiring in E1/E2
  void syncSource

  return lexicalEditor()
}
