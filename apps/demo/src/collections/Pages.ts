import { lexicalEditor } from '@payloadcms/richtext-lexical'
import type { CollectionConfig } from 'payload'
import {
  createEnsureIdsBeforeChangeHook,
  createStructureSyncAfterChangeHook,
  createStructureSyncContentFieldHook,
  createStructureSyncTitleFieldHook,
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
    beforeChange: [createEnsureIdsBeforeChangeHook({ fieldPath: 'content' })],
    afterChange: [createStructureSyncAfterChangeHook({ fieldPath: 'content' })],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      hooks: {
        beforeChange: [createStructureSyncTitleFieldHook()],
      },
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
      editor: lexicalEditor(),
      hooks: {
        beforeChange: [createStructureSyncContentFieldHook({ fieldPath: 'content' })],
      },
    },
  ],
}
