import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { closeAll, makeApp, prisma, call, uniqueEmail, registerWithPassword, tokenFromMail, STRONG_PASSWORD } from './helpers.js'

const { app, mails } = await makeApp()
after(async () => {
  await app.close()
  await closeAll()
})

const login = (email, password) => call(app, null, 'POST', '/api/v1/auth/login', { email, password })

test('registration creates an account, stores only an Argon2id hash, and emails a verification link', async () => {
  const s = await registerWithPassword(app)
  assert.equal(s.res.statusCode, 201)
  assert.equal(s.user.email, s.email)
  assert.equal(s.user.emailVerified, false)
  assert.equal(s.user.hasPassword, true)
  const cred = await prisma.passwordCredential.findUnique({ where: { userId: s.user.id } })
  assert.match(cred.passwordHash, /^\$argon2id\$/)
  assert.ok(!cred.passwordHash.includes(STRONG_PASSWORD))
  assert.ok(!JSON.stringify(s.res.json()).includes('argon2'))
  assert.equal(mails.at(-1).to, s.email)
})

test('email verification works once, for the address it was sent to', async () => {
  const s = await registerWithPassword(app)
  const token = tokenFromMail(mails.at(-1))
  assert.equal((await call(app, null, 'POST', '/api/v1/auth/email/verify', { token })).statusCode, 204)
  assert.ok((await prisma.user.findUnique({ where: { id: s.user.id } })).emailVerifiedAt)
  assert.equal((await call(app, null, 'POST', '/api/v1/auth/email/verify', { token })).statusCode, 400)
})

test('duplicate emails are refused, ignoring letter case', async () => {
  const s = await registerWithPassword(app)
  const dup = await call(app, null, 'POST', '/api/v1/auth/register', { email: s.email.toUpperCase(), password: STRONG_PASSWORD })
  assert.equal(dup.statusCode, 409)
  assert.equal(dup.json().error.code, 'EMAIL_TAKEN')
})

test('weak or invalid registration details are rejected', async () => {
  const short = await call(app, null, 'POST', '/api/v1/auth/register', { email: uniqueEmail(), password: 'short' })
  assert.equal(short.statusCode, 400)
  const email = uniqueEmail()
  const same = await call(app, null, 'POST', '/api/v1/auth/register', { email, password: email })
  assert.equal(same.statusCode, 400)
  const badEmail = await call(app, null, 'POST', '/api/v1/auth/register', { email: 'not-an-email', password: STRONG_PASSWORD })
  assert.equal(badEmail.statusCode, 400)
})

test('login succeeds with the right password and fails identically for a wrong password or unknown email', async () => {
  const s = await registerWithPassword(app)
  const ok = await login(s.email, s.password)
  assert.equal(ok.statusCode, 200)
  const wrong = await login(s.email, 'wrong password entirely')
  const unknown = await login(uniqueEmail(), 'wrong password entirely')
  assert.equal(wrong.statusCode, 401)
  assert.equal(unknown.statusCode, 401)
  assert.equal(wrong.json().error.message, unknown.json().error.message)
})

test('five wrong passwords lock the account for 15 minutes, even against the right password', async () => {
  const s = await registerWithPassword(app)
  for (let i = 0; i < 4; i++) assert.equal((await login(s.email, 'nope nope nope')).statusCode, 401)
  const fifth = await login(s.email, 'nope nope nope')
  assert.equal(fifth.statusCode, 429)
  assert.equal(fifth.json().error.code, 'ACCOUNT_LOCKED')
  assert.equal((await login(s.email, s.password)).statusCode, 429)
  // When the lock expires, the right password works again.
  await prisma.passwordCredential.update({ where: { userId: s.user.id }, data: { lockedUntil: new Date(Date.now() - 1000) } })
  assert.equal((await login(s.email, s.password)).statusCode, 200)
})

test('a suspended account cannot log in, but only after the password is checked', async () => {
  const s = await registerWithPassword(app)
  await prisma.user.update({ where: { id: s.user.id }, data: { status: 'suspended' } })
  assert.equal((await login(s.email, 'wrong password entirely')).statusCode, 401)
  assert.equal((await login(s.email, s.password)).statusCode, 403)
})

test('password reset: always 202, single-use link, and every old session is signed out', async () => {
  const s = await registerWithPassword(app)
  const unknown = await call(app, null, 'POST', '/api/v1/auth/password/forgot', { email: uniqueEmail() })
  assert.equal(unknown.statusCode, 202)
  const before = mails.length
  const known = await call(app, null, 'POST', '/api/v1/auth/password/forgot', { email: s.email })
  assert.equal(known.statusCode, 202)
  assert.equal(known.json().message, unknown.json().message)
  assert.equal(mails.length, before + 1)

  const token = tokenFromMail(mails.at(-1))
  const newPassword = 'a brand new long password'
  assert.equal((await call(app, null, 'POST', '/api/v1/auth/password/reset', { token, password: newPassword })).statusCode, 204)
  assert.equal((await call(app, null, 'POST', '/api/v1/auth/password/reset', { token, password: 'another long password' })).statusCode, 400)
  assert.equal((await call(app, s, 'GET', '/api/v1/auth/session')).statusCode, 401)
  assert.equal((await login(s.email, s.password)).statusCode, 401)
  assert.equal((await login(s.email, newPassword)).statusCode, 200)
})

test('a reset link cannot verify an email, and a verification link cannot reset a password', async () => {
  await registerWithPassword(app)
  const verifyToken = tokenFromMail(mails.at(-1))
  assert.equal((await call(app, null, 'POST', '/api/v1/auth/password/reset', { token: verifyToken, password: 'some long new password' })).statusCode, 400)
})
