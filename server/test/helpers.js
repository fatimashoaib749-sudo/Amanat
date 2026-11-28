import { randomUUID } from 'node:crypto'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import { loadConfig } from '../src/config.js'
import { buildApp } from '../src/app.js'
import { createPrisma } from '../src/db/client.js'
import { startTestDatabase } from './database.js'

// Tests use the test database only: your real PostgreSQL test database if
// TEST_DATABASE_URL is set, otherwise a private embedded one (see database.js).
// Every test makes its own users, wallets and emails, so tests never depend on each other.
const database = await startTestDatabase()
// One connection, so any query that wrongly runs outside its transaction shows up as a hang.
export const prisma = createPrisma(database.url, { max: 1 })
export const databaseKind = database.kind

/** Closes the database client and the embedded database. Call from each test file's after(). */
export async function closeAll() {
  await prisma.$disconnect()
  await database.stop()
}

/** An app with test settings and a mailer that records messages instead of sending them. */
export async function makeApp(env = {}) {
  const mails = []
  const mailer = { send: async (m) => (mails.push(m), { delivered: false }) }
  // High limits so the suite itself doesn't trip them; rate limiting has its own test.
  const config = loadConfig({ NODE_ENV: 'test', RATE_LIMIT_PER_MINUTE: '100000', AUTH_RATE_LIMIT_PER_MINUTE: '100000', ...env })
  const app = await buildApp(config, { prisma, mailer })
  return { app, mails, config }
}

/** A throwaway wallet generated for one test. Its key exists only in memory. */
export const newWallet = () => privateKeyToAccount(generatePrivateKey())
export const uniqueEmail = () => `user-${randomUUID()}@example.test`
export const STRONG_PASSWORD = 'correct horse battery staple'

/** Sends a request, attaching the session cookie and (for writes) the CSRF token. */
export function call(app, session, method, url, body, { csrf = true, headers = {} } = {}) {
  const h = { ...headers }
  if (session?.cookie) h.cookie = `amanat_session=${session.cookie}`
  if (session?.csrfToken && csrf && !['GET', 'HEAD'].includes(method)) h['x-csrf-token'] = session.csrfToken
  return app.inject({ method, url, headers: h, ...(body !== undefined ? { payload: body } : {}) })
}

export function sessionFrom(res) {
  const cookie = res.cookies.find((c) => c.name === 'amanat_session')
  const body = res.json()
  return { cookie: cookie?.value, cookieAttrs: cookie, csrfToken: body.csrfToken, user: body.user, res }
}

export async function siweMessage(app, address, url = '/api/v1/auth/siwe/nonce', session) {
  const res = await call(app, session, 'POST', url, { address })
  return res.json().message
}

/** Signs in with a wallet through the real SIWE flow. */
export async function signInWithWallet(app, account = newWallet()) {
  const message = await siweMessage(app, account.address)
  const signature = await account.signMessage({ message })
  const res = await call(app, null, 'POST', '/api/v1/auth/siwe/verify', { message, signature })
  return { ...sessionFrom(res), account }
}

export async function registerWithPassword(app, email = uniqueEmail(), password = STRONG_PASSWORD) {
  const res = await call(app, null, 'POST', '/api/v1/auth/register', { email, password })
  return { ...sessionFrom(res), email, password }
}

/** Test setup only: gives a user a role directly in the database (the API path is tested separately). */
export async function grantDirect(userId, role) {
  return prisma.roleGrant.create({ data: { userId, role, reason: 'test setup' } })
}

export async function signInAs(app, role) {
  const s = await signInWithWallet(app)
  if (role) await grantDirect(s.user.id, role)
  return s
}

export const tokenFromMail = (mail) => mail.text.match(/token=([0-9a-f]{64})/)[1]
