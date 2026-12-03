import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { toPayloadLocales, type LocaleHierarchyConfig } from '@mpcms/locale-hierarchy'
import { translationIoPlugin } from '@mpcms/plugin-translation-io'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const hierarchy: LocaleHierarchyConfig = {
  primary: 'uk',
  locales: [
    { code: 'uk', label: 'Ukrainian' },
    { code: 'en', label: 'English', fallbackLocale: 'uk' },
    { code: 'de', label: 'German', fallbackLocale: 'en' },
    { code: 'pl', label: 'Polish', fallbackLocale: 'en' },
  ],
}

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Users, Media, Pages],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || 'mpcms-dev-secret-change-me',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: sqliteAdapter({
    client: {
      url: process.env.DATABASE_URL || 'file:./mpcms-demo.db',
    },
  }),
  localization: {
    locales: toPayloadLocales(hierarchy),
    defaultLocale: hierarchy.primary,
    fallback: true,
  },
  plugins: [
    translationIoPlugin({
      collections: ['pages'],
    }),
  ],
  sharp,
})
