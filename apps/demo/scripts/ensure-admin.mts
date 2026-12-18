import { getPayload } from 'payload'
import config from '../src/payload.config.ts'

const email = 'admin@mpcms.local'
const password = 'mpcms-admin-123'

const payload = await getPayload({ config })
const existing = await payload.find({
  collection: 'users',
  where: { email: { equals: email } },
  limit: 1,
  overrideAccess: true,
})

if (existing.docs.length === 0) {
  await payload.create({
    collection: 'users',
    data: { email, password },
    overrideAccess: true,
  })
  console.log('USER_CREATED', email)
} else {
  console.log('USER_EXISTS', email)
}

process.exit(0)
