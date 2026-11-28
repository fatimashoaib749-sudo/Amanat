import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { closeAll, makeApp, prisma, call, signInAs, signInWithWallet } from './helpers.js'

const { app } = await makeApp()
after(async () => {
  await app.close()
  await closeAll()
})

test('the activity log is append-only: the database refuses UPDATE, DELETE and TRUNCATE', async () => {
  const s = await signInWithWallet(app)
  const row = await prisma.activityLog.findFirst({ where: { entityId: s.user.id } })
  await assert.rejects(() => prisma.$executeRaw`UPDATE activity_log SET action = 'tampered' WHERE id = ${row.id}`, /append-only/)
  await assert.rejects(() => prisma.$executeRaw`DELETE FROM activity_log WHERE id = ${row.id}`, /append-only/)
  await assert.rejects(() => prisma.$executeRawUnsafe('TRUNCATE activity_log'), /append-only/)
  await assert.rejects(() => prisma.activityLog.update({ where: { id: row.id }, data: { action: 'tampered' } }), /append-only/)
  assert.equal((await prisma.activityLog.findUnique({ where: { id: row.id } })).action, 'user.created')
})

test('database rules hold even if application code is bypassed', async () => {
  const s = await signInWithWallet(app)
  // Uppercase or malformed wallet addresses.
  await assert.rejects(() => prisma.userWallet.create({ data: { userId: s.user.id, address: '0x' + 'A'.repeat(40) } }))
  // A second primary wallet for the same user.
  await assert.rejects(() => prisma.userWallet.create({ data: { userId: s.user.id, address: '0x' + 'b'.repeat(40), isPrimary: true } }))
  // A role grant without a reason, or two active grants of the same role.
  await assert.rejects(() => prisma.roleGrant.create({ data: { userId: s.user.id, role: 'auditor', reason: '   ' } }))
  await prisma.roleGrant.create({ data: { userId: s.user.id, role: 'auditor', reason: 'first' } })
  await assert.rejects(() => prisma.roleGrant.create({ data: { userId: s.user.id, role: 'auditor', reason: 'second' } }))
  // A user with history can't be deleted out from under it.
  await assert.rejects(() => prisma.user.delete({ where: { id: s.user.id } }))
})

test('auditors can read the activity log, filter it and page through it', async () => {
  const auditor = await signInAs(app, 'auditor')
  const subject = await signInWithWallet(app)
  await call(app, subject, 'PATCH', '/api/v1/me', { displayName: 'First' })
  await call(app, subject, 'PATCH', '/api/v1/me', { displayName: 'Second' })
  const res = await call(app, auditor, 'GET', `/api/v1/admin/activity?entityType=user&entityId=${subject.user.id}&limit=2`)
  assert.equal(res.statusCode, 200)
  const page = res.json()
  assert.equal(page.data.length, 2)
  assert.equal(page.data[0].after.displayName, 'Second')
  assert.ok(page.nextCursor)
  const next = await call(app, auditor, 'GET', `/api/v1/admin/activity?entityType=user&entityId=${subject.user.id}&cursor=${page.nextCursor}`)
  assert.equal(next.json().data[0].action, 'user.created')
  assert.equal(next.json().nextCursor, null)
})

test('auditors have no write access anywhere in the admin API', async () => {
  const auditor = await signInAs(app, 'auditor')
  const target = await signInWithWallet(app)
  const writes = [
    ['POST', '/api/v1/admin/roles', { userId: target.user.id, role: 'auditor', reason: 'auditor trying' }],
    ['PATCH', `/api/v1/admin/users/${target.user.id}/status`, { status: 'suspended', reason: 'auditor trying' }],
  ]
  for (const [method, url, body] of writes) assert.equal((await call(app, auditor, method, url, body)).statusCode, 403, `${method} ${url}`)
})
