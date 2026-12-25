import { mongooseAdapter } from '@payloadcms/db-mongodb'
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
import { createDevPayloadLogger } from './logging/createDevPayloadLogger'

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
  logger: process.env.NODE_ENV === 'development' ? createDevPayloadLogger() : undefined,
  secret: process.env.PAYLOAD_SECRET || 'mpcms-dev-secret-change-me',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: mongooseAdapter({
    url: process.env.DATABASE_URL || 'mongodb://127.0.0.1:27017/mpcms-demo',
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
