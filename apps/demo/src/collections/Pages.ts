import type { CollectionConfig } from 'payload'
import {
  createEnsureIdsBeforeChangeHook,
  createStructureSyncAfterChangeHook,
  localizedLexicalEditor,
} from '@mpcms/lexical'

export const Pages: CollectionConfig = {
  slug: 'pages',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'updatedAt'],
  },
  access: {
    read: () => true,
  },
  hooks: {
    beforeChange: [
      createEnsureIdsBeforeChangeHook({ fieldPath: 'content', syncSource: 'edited' }),
    ],
    afterChange: [
      createStructureSyncAfterChangeHook({
        fieldPath: 'content',
        syncSource: 'edited',
        bootstrapLocalizedFields: ['title'],
      }),
    ],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      required: true,
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'content',
      type: 'richText',
      localized: true,
      editor: localizedLexicalEditor({ syncSource: 'edited' }),
      required: true,
    },
  ],
}
