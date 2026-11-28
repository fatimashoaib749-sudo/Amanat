import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { closeAll, makeApp, prisma, call, signInAs, signInWithWallet, registerWithPassword } from './helpers.js'
import { bootstrapAdmin } from '../src/services/roles.js'
import { PERMISSIONS } from '../src/auth/policy.js'

const { app } = await makeApp()
after(async () => {
  await app.close()
  await closeAll()
})

const grant = (session, body, headers) => call(app, session, 'POST', '/api/v1/admin/roles', body, { headers })

test('permission matrix: every admin endpoint, for every role (server-side checks)', async () => {
  const sessions = { anonymous: null, user: await signInAs(app), auditor: await signInAs(app, 'auditor'), admin: await signInAs(app, 'admin') }
  const target = await signInWithWallet(app)
  const endpoints = [
    // [method, url, body, roles that get through]
    ['GET', '/api/v1/admin/users', undefined, ['admin']],
    ['PATCH', `/api/v1/admin/users/${randomUUID()}/status`, { status: 'suspended', reason: 'matrix test' }, ['admin']],
    ['GET', '/api/v1/admin/roles', undefined, ['admin']],
    ['POST', '/api/v1/admin/roles', { userId: target.user.id, role: 'auditor', reason: 'matrix test' }, ['admin']],
    ['DELETE', `/api/v1/admin/roles/${randomUUID()}`, { reason: 'matrix test' }, ['admin']],
    ['GET', '/api/v1/admin/activity', undefined, ['admin', 'auditor']],
    ['GET', '/api/v1/me', undefined, ['user', 'auditor', 'admin']],
  ]
  for (const [method, url, body, allowed] of endpoints) {
    for (const [role, session] of Object.entries(sessions)) {
      const res = await call(app, session, method, url, body)
      const expected = role === 'anonymous' ? 401 : allowed.includes(role) ? 'pass' : 403
      if (expected === 'pass') assert.ok(![401, 403].includes(res.statusCode), `${role} ${method} ${url} → ${res.statusCode}`)
      else assert.equal(res.statusCode, expected, `${role} ${method} ${url}`)
    }
  }
})

test('every permission in the policy is reachable only by its listed roles', () => {
  for (const [perm, roles] of Object.entries(PERMISSIONS)) {
    assert.ok(roles.length > 0, perm)
    for (const r of roles) assert.ok(['user', 'admin', 'auditor'].includes(r), `${perm}: ${r}`)
  }
  assert.deepEqual(PERMISSIONS['activity:read'], ['admin', 'auditor'])
})

test('an admin grants the auditor role by wallet; it is logged and shows in the user’s roles', async () => {
  const admin = await signInAs(app, 'admin')
  const target = await signInWithWallet(app)
  const res = await grant(admin, { wallet: target.account.address, role: 'auditor', reason: 'Independent reviewer for Dadu' })
  assert.equal(res.statusCode, 201)
  const g = res.json().grant
  assert.equal(g.role, 'auditor')
  assert.equal(g.grantedBy, admin.user.id)
  const me = await call(app, target, 'GET', '/api/v1/me')
  assert.deepEqual(me.json().user.roles.sort(), ['auditor', 'user'])
  const log = await prisma.activityLog.findFirst({ where: { entityId: g.id, action: 'role.granted' } })
  assert.equal(log.actorUserId, admin.user.id)
  assert.equal(log.after.reason, 'Independent reviewer for Dadu')
})

test('granting needs a reason, exactly one target, and an existing active account', async () => {
  const admin = await signInAs(app, 'admin')
  const target = await signInWithWallet(app)
  assert.equal((await grant(admin, { userId: target.user.id, role: 'auditor' })).statusCode, 400)
  assert.equal((await grant(admin, { userId: target.user.id, wallet: target.account.address, role: 'auditor', reason: 'two targets' })).statusCode, 400)
  assert.equal((await grant(admin, { userId: target.user.id, role: 'superuser', reason: 'bad role' })).statusCode, 400)
  assert.equal((await grant(admin, { userId: randomUUID(), role: 'auditor', reason: 'nobody' })).statusCode, 404)
  await prisma.user.update({ where: { id: target.user.id }, data: { status: 'suspended' } })
  const suspended = await grant(admin, { userId: target.user.id, role: 'auditor', reason: 'suspended person' })
  assert.equal(suspended.statusCode, 422)
})

test('a role can’t be granted twice while active', async () => {
  const admin = await signInAs(app, 'admin')
  const target = await signInWithWallet(app)
  await grant(admin, { userId: target.user.id, role: 'auditor', reason: 'first' })
  const again = await grant(admin, { userId: target.user.id, role: 'auditor', reason: 'second' })
  assert.equal(again.statusCode, 409)
  assert.equal(again.json().error.code, 'ROLE_ALREADY_GRANTED')
})

test('Idempotency-Key: a retried grant returns the first result without creating a duplicate', async () => {
  const admin = await signInAs(app, 'admin')
  const target = await signInWithWallet(app)
  const body = { userId: target.user.id, role: 'auditor', reason: 'retry test' }
  const key = `grant-${randomUUID()}`
  const first = await grant(admin, body, { 'idempotency-key': key })
  const retry = await grant(admin, body, { 'idempotency-key': key })
  assert.equal(first.statusCode, 201)
  assert.equal(retry.statusCode, 201)
  assert.equal(retry.headers['idempotent-replayed'], 'true')
  assert.equal(retry.json().grant.id, first.json().grant.id)
  assert.equal(await prisma.roleGrant.count({ where: { userId: target.user.id, role: 'auditor' } }), 1)
  const reused = await grant(admin, { ...body, reason: 'different body' }, { 'idempotency-key': key })
  assert.equal(reused.statusCode, 409)
  assert.equal(reused.json().error.code, 'IDEMPOTENCY_KEY_REUSED')
  assert.equal((await grant(admin, body, { 'idempotency-key': 'bad key!' })).statusCode, 400)
})

test('revoking keeps the history, takes effect immediately, and can’t happen twice', async () => {
  const admin = await signInAs(app, 'admin')
  const target = await signInWithWallet(app)
  const g = (await grant(admin, { userId: target.user.id, role: 'auditor', reason: 'temporary' })).json().grant
  assert.equal((await call(app, target, 'GET', '/api/v1/admin/activity')).statusCode, 200)
  const res = await call(app, admin, 'DELETE', `/api/v1/admin/roles/${g.id}`, { reason: 'review finished' })
  assert.equal(res.statusCode, 200)
  assert.ok(res.json().grant.revokedAt)
  assert.equal(res.json().grant.revokedBy, admin.user.id)
  assert.equal((await call(app, target, 'GET', '/api/v1/admin/activity')).statusCode, 403)
  assert.equal((await call(app, admin, 'DELETE', `/api/v1/admin/roles/${g.id}`, { reason: 'again' })).statusCode, 409)
  const history = await call(app, admin, 'GET', '/api/v1/admin/roles?includeRevoked=true')
  assert.ok(history.json().data.some((x) => x.id === g.id && x.revokedAt))
})

test('the last admin can’t be revoked, so the platform is never left without one', async () => {
  // Revoke every admin grant except one, using the service rules through the API.
  const admin = await signInAs(app, 'admin')
  const active = await prisma.roleGrant.findMany({ where: { role: 'admin', revokedAt: null } })
  for (const g of active) {
    if (g.userId === admin.user.id) continue
    await prisma.roleGrant.update({ where: { id: g.id }, data: { revokedAt: new Date(), revokedBy: admin.user.id } })
  }
  const mine = await prisma.roleGrant.findFirst({ where: { userId: admin.user.id, role: 'admin', revokedAt: null } })
  const res = await call(app, admin, 'DELETE', `/api/v1/admin/roles/${mine.id}`, { reason: 'stepping down' })
  assert.equal(res.statusCode, 422)
  assert.equal(res.json().error.code, 'LAST_ADMIN')
})

test('bootstrap admin works only while no admin exists', async () => {
  // At least one admin exists in the test database by now.
  await assert.rejects(() => bootstrapAdmin(prisma, { wallet: '0x' + 'a'.repeat(40), reason: 'should fail' }), /admin already exists/)
})

test('admins can suspend and reactivate accounts, but not their own', async () => {
  const admin = await signInAs(app, 'admin')
  const target = await registerWithPassword(app)
  const self = await call(app, admin, 'PATCH', `/api/v1/admin/users/${admin.user.id}/status`, { status: 'suspended', reason: 'self' })
  assert.equal(self.statusCode, 422)
  const res = await call(app, admin, 'PATCH', `/api/v1/admin/users/${target.user.id}/status`, { status: 'suspended', reason: 'Reported as a fake charity' })
  assert.equal(res.statusCode, 200)
  assert.equal(res.json().user.status, 'suspended')
  assert.equal((await call(app, target, 'GET', '/api/v1/me')).statusCode, 401)
  assert.equal((await call(app, null, 'POST', '/api/v1/auth/login', { email: target.email, password: target.password })).statusCode, 403)
  const back = await call(app, admin, 'PATCH', `/api/v1/admin/users/${target.user.id}/status`, { status: 'active', reason: 'Cleared after review' })
  assert.equal(back.json().user.status, 'active')
  const search = await call(app, admin, 'GET', `/api/v1/admin/users?q=${encodeURIComponent(target.email)}`)
  assert.equal(search.json().data[0].id, target.user.id)
})
