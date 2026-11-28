import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { closeAll, makeApp, prisma, call, newWallet, siweMessage, signInWithWallet, sessionFrom } from './helpers.js'

const { app } = await makeApp()
after(async () => {
  await app.close()
  await closeAll()
})

const verify = (message, signature) => call(app, null, 'POST', '/api/v1/auth/siwe/verify', { message, signature })

test('the nonce message names this site, the Fuji chain and promises no transaction', async () => {
  const w = newWallet()
  const message = await siweMessage(app, w.address)
  assert.match(message, /^localhost:5173 wants you to sign in with your Ethereum account:/)
  assert.match(message, new RegExp(w.address))
  assert.match(message, /Chain ID: 43113/)
  assert.match(message, /does not send a transaction or cost any gas/)
})

test('first wallet sign-in creates an account, a primary wallet and a secure session cookie', async () => {
  const s = await signInWithWallet(app)
  assert.equal(s.res.statusCode, 201)
  assert.equal(s.user.wallets.length, 1)
  assert.equal(s.user.wallets[0].address, s.account.address.toLowerCase())
  assert.equal(s.user.wallets[0].isPrimary, true)
  assert.deepEqual(s.user.roles, ['user'])
  assert.equal(s.cookieAttrs.httpOnly, true)
  assert.equal(s.cookieAttrs.sameSite, 'Lax')
  assert.equal(s.cookieAttrs.path, '/')
  assert.match(s.csrfToken, /^[0-9a-f]{64}$/)
  // Only the hash of the token is stored.
  assert.equal(await prisma.session.count({ where: { tokenHash: s.cookie } }), 0)
  const created = await prisma.activityLog.findFirst({ where: { entityId: s.user.id, action: 'user.created' } })
  assert.equal(created.after.method, 'siwe')
})

test('signing in again with the same wallet reaches the same account', async () => {
  const first = await signInWithWallet(app)
  const again = await signInWithWallet(app, first.account)
  assert.equal(again.res.statusCode, 200)
  assert.equal(again.user.id, first.user.id)
})

test('a signature can only be used once (replay is refused)', async () => {
  const w = newWallet()
  const message = await siweMessage(app, w.address)
  const signature = await w.signMessage({ message })
  assert.equal((await verify(message, signature)).statusCode, 201)
  const replay = await verify(message, signature)
  assert.equal(replay.statusCode, 401)
  assert.equal(replay.json().error.code, 'SIGNATURE_INVALID')
})

test('a signature from a different wallet is refused', async () => {
  const w = newWallet()
  const message = await siweMessage(app, w.address)
  const signature = await newWallet().signMessage({ message })
  assert.equal((await verify(message, signature)).statusCode, 401)
})

test('an edited message is refused (domain, chain, or nonce changed)', async () => {
  const w = newWallet()
  const message = await siweMessage(app, w.address)
  for (const tampered of [
    message.replace('localhost:5173', 'evil.example'),
    message.replace('Chain ID: 43113', 'Chain ID: 1'),
    message.replace(/Nonce: [0-9a-f]+/, 'Nonce: 0123456789abcdef0123456789abcdef'),
  ]) {
    const signature = await w.signMessage({ message: tampered })
    assert.equal((await verify(tampered, signature)).statusCode, 401, tampered.split('\n')[0])
  }
})

test('an expired nonce is refused', async () => {
  const w = newWallet()
  const message = await siweMessage(app, w.address)
  const nonce = message.match(/Nonce: ([0-9a-f]+)/)[1]
  await prisma.authNonce.update({ where: { nonce }, data: { expiresAt: new Date(Date.now() - 1000) } })
  assert.equal((await verify(message, await w.signMessage({ message }))).statusCode, 401)
})

test('a nonce issued for linking cannot be used to sign in', async () => {
  const owner = await signInWithWallet(app)
  const w = newWallet()
  const message = await siweMessage(app, w.address, '/api/v1/me/wallets/nonce', owner)
  assert.equal((await verify(message, await w.signMessage({ message }))).statusCode, 401)
})

test('invalid addresses and malformed bodies are rejected with 400', async () => {
  const bad = await call(app, null, 'POST', '/api/v1/auth/siwe/nonce', { address: '0x123' })
  assert.equal(bad.statusCode, 400)
  assert.equal(bad.json().error.code, 'VALIDATION_FAILED')
  const garbage = await verify('not a siwe message', '0x1234')
  assert.equal(garbage.statusCode, 401)
})

test('a suspended account cannot sign in with its wallet', async () => {
  const s = await signInWithWallet(app)
  await prisma.user.update({ where: { id: s.user.id }, data: { status: 'suspended' } })
  const again = await signInWithWallet(app, s.account)
  assert.equal(again.res.statusCode, 403)
  assert.equal(again.res.json().error.code, 'ACCOUNT_SUSPENDED')
  assert.equal(sessionFrom(again.res).cookie, undefined)
})
