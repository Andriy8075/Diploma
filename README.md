# MPCMS — Multilingual Payload Content Management System

Diploma project: multilingual support for Payload CMS, focused on a Lexical rich-text editor with stable node IDs and cross-locale structure sync.

## Structure

```
apps/demo              Payload + Next.js demo (uk, en, de, pl)
packages/mpcms-lexical  Localized Lexical editor (core)
packages/mpcms-plugin-translation-io  Export/import for translators
packages/mpcms-locale-hierarchy       Locale fallback helpers
packages/mpcms-cli     Init localization defaults
docs/thesis            Thesis materials
```

## Quick start

MongoDB must be running locally. The demo app reads `DATABASE_URL` from `apps/demo/.env` (see `apps/demo/.env.example`).

```bash
pnpm install
pnpm dev
```

- Site: http://localhost:3020  
- Admin: http://localhost:3020/admin  
- Translation export (auth required in prod): `GET /api/mpcms/translations/export`

### Packages

| Package | Role |
|---------|------|
| `@mpcms/lexical` | Node IDs + structure sync between locales |
| `@mpcms/plugin-translation-io` | JSON export/import for translators |
| `@mpcms/locale-hierarchy` | Fallback chain helpers |
| `@mpcms/cli` | `mpcms init` localization snippet |

### Tests

```bash
pnpm --filter @mpcms/lexical test
pnpm --filter @mpcms/locale-hierarchy test
pnpm --filter @mpcms/plugin-translation-io test
pnpm --filter @mpcms/demo test:int
```

Admin smoke login (local): `admin@mpcms.local` / `mpcms-admin-123` (created by `apps/demo/scripts/ensure-admin.mts`).

