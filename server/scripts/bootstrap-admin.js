// Grants the very first admin role. Refuses if an admin already exists.
//
//   npm run bootstrap-admin -w @amanat/server -- --wallet 0xYourWallet --reason "Platform owner"
//   npm run bootstrap-admin -w @amanat/server -- --email you@example.com --reason "Platform owner"
//
// After this, further admins and auditors are granted from the admin API, and every
// grant is recorded in the activity log.
import { parseArgs } from 'node:util'
import { loadConfig } from '../src/config.js'
import { createPrisma } from '../src/db/client.js'
import { bootstrapAdmin } from '../src/services/roles.js'
import { normaliseAddress } from '../src/lib/security.js'

const { values } = parseArgs({ options: { wallet: { type: 'string' }, email: { type: 'string' }, reason: { type: 'string' } } })
const wallet = values.wallet ? normaliseAddress(values.wallet) : undefined
if (values.wallet && !wallet) throw new Error('--wallet must be a 0x address')
if (!wallet && !values.email) throw new Error('Pass --wallet or --email')
if (!values.reason || values.reason.trim().length < 3) throw new Error('Pass --reason "why this person is the first admin"')

const prisma = createPrisma(loadConfig().databaseUrl)
try {
  const grant = await bootstrapAdmin(prisma, { wallet, email: values.email, reason: values.reason.trim() })
  console.log(`Admin role granted (grant ${grant.id}) to user ${grant.userId}.`)
} finally {
  await prisma.$disconnect()
}
