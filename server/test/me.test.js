import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { closeAll, makeApp, prisma, call, newWallet, siweMessage, signInWithWallet, registerWithPassword, uniqueEmail, tokenFromMail, STRONG_PASSWORD } from './helpers.js'

const { app, mails } = await makeApp()
after(async () => {
  await app.close()
  await closeAll()
})

async function linkWallet(session, wallet = newWallet()) {
  const message = await siweMessage(app, wallet.address, '/api/v1/me/wallets/nonce', session)
  const signature = await wallet.signMessage({ message })
  return { res: await call(app, session, 'POST', '/api/v1/me/wallets', { message, signature }), wallet }
}

test('GET /me needs sign-in and never exposes secrets', async () => {
  assert.equal((await call(app, null, 'GET', '/api/v1/me')).statusCode, 401)
  const s = await registerWithPassword(app)
  const res = await call(app, s, 'GET', '/api/v1/me')
  assert.equal(res.statusCode, 200)
  const text = res.body
  assert.ok(!/password_?hash|argon2|token_?hash/i.test(text))
})

test('profile updates are recorded in the activity log with before and after', async () => {
  const s = await signInWithWallet(app)
  const res = await call(app, s, 'PATCH', '/api/v1/me', { displayName: 'Bilal' })
  assert.equal(res.json().user.displayName, 'Bilal')
  const log = await prisma.activityLog.findFirst({ where: { entityId: s.user.id, action: 'user.profile_updated' } })
  assert.equal(log.before.displayName, null)
  assert.equal(log.after.displayName, 'Bilal')
  assert.equal(log.actorUserId, s.user.id)
})

test('adding an email to a wallet account sends a verification link; a taken email is refused', async () => {
  const taken = await registerWithPassword(app)
  const s = await signInWithWallet(app)
  const email = uniqueEmail()
  const ok = await call(app, s, 'PATCH', '/api/v1/me', { email })
  assert.equal(ok.json().user.email, email)
  assert.equal(ok.json().user.emailVerified, false)
  assert.equal(mails.at(-1).to, email)
  const clash = await call(app, s, 'PATCH', '/api/v1/me', { email: taken.email.toUpperCase() })
  assert.equal(clash.statusCode, 409)
  assert.equal(clash.json().error.code, 'EMAIL_TAKEN')
})

test('unknown fields are rejected rather than silently ignored', async () => {
  const s = await signInWithWallet(app)
  const res = await call(app, s, 'PATCH', '/api/v1/me', { status: 'active', roles: ['admin'] })
  assert.equal(res.statusCode, 400)
})

test('linking a second wallet needs a signature from that wallet', async () => {
  const s = await signInWithWallet(app)
  const { res, wallet } = await linkWallet(s)
  assert.equal(res.statusCode, 201)
  const wallets = res.json().user.wallets
  assert.equal(wallets.length, 2)
  assert.equal(wallets.find((w) => w.address === wallet.address.toLowerCase()).isPrimary, false)

  // A signature from the wrong wallet is refused.
  const other = newWallet()
  const message = await siweMessage(app, other.address, '/api/v1/me/wallets/nonce', s)
  const bad = await call(app, s, 'POST', '/api/v1/me/wallets', { message, signature: await newWallet().signMessage({ message }) })
  assert.equal(bad.statusCode, 401)
})

test('a wallet that belongs to another account cannot be linked', async () => {
  const a = await signInWithWallet(app)
  const b = await signInWithWallet(app)
  const { res } = await linkWallet(b, a.account)
  assert.equal(res.statusCode, 409)
  assert.equal(res.json().error.code, 'WALLET_TAKEN')
})

test('your only way to sign in cannot be removed; removing the primary promotes another', async () => {
  const s = await signInWithWallet(app)
  const only = await call(app, s, 'DELETE', `/api/v1/me/wallets/${s.account.address}`)
  assert.equal(only.statusCode, 422)
  assert.equal(only.json().error.code, 'LAST_SIGN_IN_METHOD')

  const { wallet } = await linkWallet(s)
  const removed = await call(app, s, 'DELETE', `/api/v1/me/wallets/${s.account.address}`)
  assert.equal(removed.statusCode, 200)
  assert.deepEqual(removed.json().user.wallets.map((w) => [w.address, w.isPrimary]), [[wallet.address.toLowerCase(), true]])
})

test('setting and changing a password; the current password is required to change it', async () => {
  const s = await signInWithWallet(app)
  const noEmail = await call(app, s, 'POST', '/api/v1/me/password', { newPassword: STRONG_PASSWORD })
  assert.equal(noEmail.statusCode, 422)
  const email = uniqueEmail()
  await call(app, s, 'PATCH', '/api/v1/me', { email })
  assert.equal((await call(app, s, 'POST', '/api/v1/me/password', { newPassword: STRONG_PASSWORD })).statusCode, 204)
  const noCurrent = await call(app, s, 'POST', '/api/v1/me/password', { newPassword: 'another long password' })
  assert.equal(noCurrent.statusCode, 401)
  const change = await call(app, s, 'POST', '/api/v1/me/password', { currentPassword: STRONG_PASSWORD, newPassword: 'another long password' })
  assert.equal(change.statusCode, 204)
  // The session that changed it stays signed in.
  assert.equal((await call(app, s, 'GET', '/api/v1/me')).statusCode, 200)
  const login = await call(app, null, 'POST', '/api/v1/auth/login', { email, password: 'another long password' })
  assert.equal(login.statusCode, 200)
})

test('changing a password signs out other sessions', async () => {
  const s = await registerWithPassword(app)
  const other = await call(app, null, 'POST', '/api/v1/auth/login', { email: s.email, password: s.password })
  const otherSession = { cookie: other.cookies.find((c) => c.name === 'amanat_session').value, csrfToken: other.json().csrfToken }
  await call(app, s, 'POST', '/api/v1/me/password', { currentPassword: s.password, newPassword: 'a different long password' })
  assert.equal((await call(app, otherSession, 'GET', '/api/v1/me')).statusCode, 401)
  assert.equal((await call(app, s, 'GET', '/api/v1/me')).statusCode, 200)
})

test('a verification link stops working if the email is changed before it is used', async () => {
  const s = await registerWithPassword(app)
  const oldToken = tokenFromMail(mails.at(-1))
  await call(app, s, 'PATCH', '/api/v1/me', { email: uniqueEmail() })
  assert.equal((await call(app, null, 'POST', '/api/v1/auth/email/verify', { token: oldToken })).statusCode, 400)
})
