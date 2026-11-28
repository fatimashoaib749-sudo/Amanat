import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { closeAll, makeApp, prisma, call, signInWithWallet, registerWithPassword } from './helpers.js'
import { sha256 } from '../src/lib/security.js'

const { app } = await makeApp()
after(async () => {
  await app.close()
  await closeAll()
})

test('GET /auth/session needs a valid session cookie', async () => {
  assert.equal((await call(app, null, 'GET', '/api/v1/auth/session')).statusCode, 401)
  assert.equal((await call(app, { cookie: 'f'.repeat(64) }, 'GET', '/api/v1/auth/session')).statusCode, 401)
  assert.equal((await call(app, { cookie: 'not-a-token' }, 'GET', '/api/v1/auth/session')).statusCode, 401)
  const s = await signInWithWallet(app)
  const res = await call(app, s, 'GET', '/api/v1/auth/session')
  assert.equal(res.statusCode, 200)
  assert.equal(res.json().user.id, s.user.id)
  assert.equal(res.json().csrfToken, s.csrfToken)
})

test('a signed-in write without the CSRF token, or with a wrong one, is refused', async () => {
  const s = await signInWithWallet(app)
  const none = await call(app, s, 'PATCH', '/api/v1/me', { displayName: 'Ayesha' }, { csrf: false })
  assert.equal(none.statusCode, 403)
  assert.equal(none.json().error.code, 'CSRF_INVALID')
  const wrong = await call(app, { ...s, csrfToken: 'a'.repeat(64) }, 'PATCH', '/api/v1/me', { displayName: 'Ayesha' })
  assert.equal(wrong.statusCode, 403)
  const right = await call(app, s, 'PATCH', '/api/v1/me', { displayName: 'Ayesha' })
  assert.equal(right.statusCode, 200)
})

test('another session’s CSRF token does not work', async () => {
  const a = await signInWithWallet(app)
  const b = await signInWithWallet(app)
  const res = await call(app, { cookie: a.cookie, csrfToken: b.csrfToken }, 'PATCH', '/api/v1/me', { displayName: 'X' })
  assert.equal(res.statusCode, 403)
})

test('writes from a website we don’t serve are refused, even without a session', async () => {
  const res = await call(app, null, 'POST', '/api/v1/auth/login', { email: 'a@b.test', password: 'x' }, { headers: { origin: 'https://evil.example' } })
  assert.equal(res.statusCode, 403)
  assert.equal(res.json().error.code, 'ORIGIN_NOT_ALLOWED')
})

test('logging out revokes the session on the server and clears the cookie', async () => {
  const s = await registerWithPassword(app)
  const out = await call(app, s, 'POST', '/api/v1/auth/logout')
  assert.equal(out.statusCode, 204)
  assert.ok(out.cookies.find((c) => c.name === 'amanat_session' && c.value === ''))
  assert.equal((await call(app, s, 'GET', '/api/v1/auth/session')).statusCode, 401)
  assert.ok((await prisma.session.findUnique({ where: { tokenHash: sha256(s.cookie) } })).revokedAt)
})

test('expired sessions stop working', async () => {
  const s = await signInWithWallet(app)
  await prisma.session.update({ where: { tokenHash: sha256(s.cookie) }, data: { expiresAt: new Date(Date.now() - 1000) } })
  assert.equal((await call(app, s, 'GET', '/api/v1/auth/session')).statusCode, 401)
})

test('sessions of a suspended account stop working immediately', async () => {
  const s = await signInWithWallet(app)
  await prisma.user.update({ where: { id: s.user.id }, data: { status: 'suspended' } })
  assert.equal((await call(app, s, 'GET', '/api/v1/me')).statusCode, 401)
})

test('sign-in routes are rate limited per IP', async () => {
  const { app: limited } = await makeApp({ AUTH_RATE_LIMIT_PER_MINUTE: '3' })
  const codes = []
  for (let i = 0; i < 5; i++) codes.push((await call(limited, null, 'POST', '/api/v1/auth/login', { email: 'x@y.test', password: 'whatever pass' })).statusCode)
  await limited.close()
  assert.deepEqual(codes.slice(0, 3), [401, 401, 401])
  assert.deepEqual(codes.slice(3), [429, 429])
})
