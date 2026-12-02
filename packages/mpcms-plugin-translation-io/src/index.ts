import type { Config, Plugin } from 'payload'

import { extractTranslatableUnits } from './extract.js'
import { applyTranslationUnits } from './apply.js'
import type { TranslationExportFile, TranslationUnit } from './types.js'

export type { TranslationExportFile, TranslationUnit }
export { extractTranslatableUnits, applyTranslationUnits }

export type TranslationIoPluginOptions = {
  /**
   * Collection slugs included in export/import.
   * Empty = all collections.
   */
  collections?: string[]
}

/**
 * Payload plugin skeleton for translation export/import.
 * Endpoints and admin UI are expanded in E4; core extract/apply is usable now.
 */
export const translationIoPlugin =
  (options: TranslationIoPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    const collections = options.collections

    return {
      ...incomingConfig,
      endpoints: [
        ...(incomingConfig.endpoints || []),
        {
          path: '/mpcms/translations/export',
          method: 'get',
          handler: async (req) => {
            const payload = req.payload
            const locale =
              typeof req.query?.locale === 'string' ? req.query.locale : undefined
            const targetLocalesParam =
              typeof req.query?.targetLocales === 'string'
                ? req.query.targetLocales.split(',').map((s) => s.trim())
                : undefined

            const slugs =
              collections && collections.length > 0
                ? collections
                : payload.config.collections.map((c) => c.slug)

            const units: TranslationUnit[] = []

            for (const slug of slugs) {
              const result = await payload.find({
                collection: slug,
                locale: locale || 'all',
                limit: 100,
                depth: 0,
                overrideAccess: true,
                req,
              })

              for (const doc of result.docs) {
                units.push(
                  ...extractTranslatableUnits({
                    collection: slug,
                    doc,
                    primaryLocale:
                      typeof payload.config.localization === 'object'
                        ? payload.config.localization.defaultLocale
                        : 'en',
                    targetLocales: targetLocalesParam,
                  }),
                )
              }
            }

            const body: TranslationExportFile = {
              version: 1,
              exportedAt: new Date().toISOString(),
              units,
            }

            return Response.json(body)
          },
        },
        {
          path: '/mpcms/translations/import',
          method: 'post',
          handler: async (req) => {
            const file = (await req.json?.()) as TranslationExportFile
            if (!file?.units) {
              return Response.json({ error: 'Invalid body' }, { status: 400 })
            }

            const updated = await applyTranslationUnits(req.payload, file.units, req)

            return Response.json({ updated })
          },
        },
      ],
    }
  }
