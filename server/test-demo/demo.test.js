import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveRules } from '@amanat/shared'
import { buildDemoApp } from '../src/mvp/app.js'
import { compileContract, startLocalChain } from '../src/mvp/local-chain.js'

// End-to-end: a fresh local Hardhat chain, the real Amanat contract, the demo API.
// Storage: the JSON file, or MySQL when TEST_MYSQL_URL is set (use a database just for
// tests, e.g. .../amanat_demo_test: its demo rows are replaced on every run).
const mysqlUrl = process.env.TEST_MYSQL_URL || null
let chain, app, dir

const freePort = () =>
  new Promise((resolve) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => resolve(port))
    })
  })

before(async () => {
  await compileContract()
  chain = await startLocalChain(await freePort())
  dir = mkdtempSync(join(tmpdir(), 'amanat-demo-'))
  app = await buildDemoApp({ rpcUrl: chain.rpcUrl, storeFile: join(dir, 'store.json'), mysqlUrl, rules: resolveRules() })
})

after(async () => {
  await app?.close()
  chain?.stop()
  if (dir) rmSync(dir, { recursive: true, force: true })
})

const api = (method, url, as, body) =>
  app.inject({ method, url: `/api/v1${url}`, headers: as ? { 'x-demo-account': as } : {}, ...(body !== undefined ? { payload: body } : {}) })
const ok = async (res, status = [200, 201]) => {
  assert.ok([].concat(status).includes(res.statusCode), `${res.statusCode} ${res.body}`)
  return res.json()
}
const fail = async (res, status, code) => {
  assert.equal(res.statusCode, status, res.body)
  if (code) assert.equal(res.json().error.code, code)
  return res.json()
}

test('health and every chain record say the chain is local and simulated', async () => {
  const h = (await app.inject({ method: 'GET', url: '/health' })).json()
  assert.equal(h.chain.simulated, true)
  assert.equal(h.chain.network, 'local-simulated')
  assert.equal(h.campaigns, 2)
  const ledger = await ok(await api('GET', '/ledger'))
  assert.ok(ledger.data.length > 5)
  assert.ok(ledger.data.every((e) => e.chain.simulated === true && /^0x[0-9a-f]{64}$/.test(e.txHash)))
})

test('demo accounts and seeded data come from the contract', async () => {
  const accounts = await ok(await api('GET', '/demo/accounts'))
  assert.equal(accounts.data.find((a) => a.id === 'org').organisationStatus, 'approved')
  assert.equal(accounts.data.find((a) => a.id === 'org2').organisationStatus, 'pending')
  const orgs = await ok(await api('GET', '/organisations'))
  assert.equal(orgs.data.length, 2)
  const c = (await ok(await api('GET', '/campaigns/1'))).campaign
  assert.equal(c.title, 'Flood relief, Dadu (demo)')
  assert.equal(c.money.goal.avax, '10')
  assert.equal(c.money.donated.avax, '5.5')
  assert.equal(c.money.locked.avax, '5.5')
  assert.equal(c.money.released.avax, '0')
  assert.equal(c.milestones.length, 2)
  const food = await ok(await api('GET', '/campaigns?domain=food'))
  assert.equal(food.data.length, 1)
})

test('1. organisation registration and admin approval', async () => {
  // org2 starts pending and cannot create campaigns.
  const body = { title: 'Water filters (demo)', fundingDays: 7, completionDays: 30, milestones: [{ title: 'Buy filters', amountAvax: '1', destination: 'hospital' }] }
  await fail(await api('POST', '/campaigns', 'org2', body), 422, 'OrganisationNotApproved')
  // Only the admin may approve.
  await fail(await api('POST', '/admin/organisations/org2/approve', 'donor1'), 403)
  const approved = await ok(await api('POST', '/admin/organisations/org2/approve', 'admin'))
  assert.equal(approved.organisation.status, 'approved')
  assert.equal(approved.transaction.chain.simulated, true)
  const created = await ok(await api('POST', '/campaigns', 'org2', body))
  assert.equal(created.campaign.organisation.name, 'Quetta Women Welfare')
  // Registering twice is refused by the contract.
  await fail(await api('POST', '/organisations', 'org', { name: 'Again' }), 422, 'AlreadyRegistered')
})

test('2. campaign creation is validated before and by the contract', async () => {
  const base = { title: 'Bad campaign', fundingDays: 7, completionDays: 30 }
  await fail(await api('POST', '/campaigns', 'org', { ...base, milestones: [] }), 400)
  await fail(await api('POST', '/campaigns', 'org', { ...base, milestones: [{ title: 'x', amountAvax: 'abc', destination: 'shop' }] }), 400)
  await fail(await api('POST', '/campaigns', 'org', { ...base, milestones: [{ title: 'x', amountAvax: '1', destination: 'org' }] }), 422, 'InvalidDestination')
  await fail(await api('POST', '/campaigns', 'donor1', { ...base, milestones: [{ title: 'x', amountAvax: '1', destination: 'shop' }] }), 403)
  await fail(await api('POST', '/campaigns', null, base), 401, 'DEMO_ACCOUNT_REQUIRED')
  await fail(await api('POST', '/campaigns', 'org', { ...base, objectionWindowSeconds: 10, milestones: [{ title: 'x', amountAvax: '1', destination: 'shop' }] }), 422, 'InvalidObjectionWindow')
})

test('3–9. the full donation-to-milestone workflow on campaign 1', async () => {
  // 3. Donations: one that would pass the goal is refused; the exact remainder is accepted.
  await fail(await api('POST', '/campaigns/1/donations', 'donor3', { amountAvax: '5' }), 422, 'ExceedsGoal')
  const d = await ok(await api('POST', '/campaigns/1/donations', 'donor3', { amountAvax: '4.5' }))
  assert.equal(d.campaign.money.donated.avax, '10')
  assert.equal(d.campaign.money.remainingToGoal.avax, '0')

  // 4–5. Proof for milestone 1 (only the organisation can submit it).
  await fail(await api('POST', '/campaigns/1/milestones/current/proof', 'donor1', { label: 'fake' }), 403)
  const p = await ok(await api('POST', '/campaigns/1/milestones/current/proof', 'org', { label: 'Ration shop receipt #4471', note: '500 bags' }))
  assert.equal(p.milestone.state, 'proof_submitted')
  assert.match(p.milestone.proof.hash, /^0x[0-9a-f]{64}$/)

  // 6–7. Objections: donor2 gave 2.5 of 10 = 25% < 30%, so no freeze yet.
  let o = (await ok(await api('POST', '/campaigns/1/milestones/current/objections', 'donor2'))).objections
  assert.equal(o.threshold.percent, 30)
  assert.equal(o.snapshotTotal.avax, '10')
  assert.equal(o.requiredToFreeze.avax, '3')
  assert.equal(o.freezeVotes.avax, '2.5')
  assert.equal(o.frozen, false)
  await fail(await api('POST', '/campaigns/1/milestones/current/objections', 'donor2'), 422, 'AlreadyVoted')
  await fail(await api('POST', '/campaigns/1/milestones/current/objections', 'shop'), 422, 'NotEligibleToVote')

  // 8. Release is refused while the window is open, then pays the shop directly.
  await fail(await api('POST', '/campaigns/1/milestones/current/release', 'donor1'), 422, 'ObjectionWindowOpen')
  await ok(await api('POST', '/demo/advance-time', null, { seconds: 121 }))
  await fail(await api('POST', '/campaigns/1/milestones/current/objections', 'donor1'), 422, 'ObjectionWindowClosed')
  const before = BigInt((await ok(await api('GET', '/demo/accounts'))).data.find((a) => a.id === 'shop').balance.wei)
  const r = await ok(await api('POST', '/campaigns/1/milestones/current/release', 'donor1'))
  assert.equal(r.released.state, 'released')
  assert.equal(r.campaign.money.released.avax, '4')
  assert.equal(r.campaign.money.locked.avax, '6')
  const afterBal = BigInt((await ok(await api('GET', '/demo/accounts'))).data.find((a) => a.id === 'shop').balance.wei)
  assert.equal(afterBal - before, 4n * 10n ** 18n)

  // 9. Public history: every step is in the ledger, and the donor can track their money.
  const ledger = await ok(await api('GET', '/ledger?campaignId=1'))
  for (const t of ['CampaignCreated', 'Donated', 'ProofSubmitted', 'VoteCast', 'MilestoneReleased']) assert.ok(ledger.data.some((e) => e.type === t), t)
  const donations = await ok(await api('GET', '/campaigns/1/donations'))
  assert.equal(donations.data.length, 3)
  const tx = await ok(await api('GET', `/transactions/${r.transaction.hash}`))
  assert.equal(tx.events[0].type, 'MilestoneReleased')
  const mine = await ok(await api('GET', '/donors/donor3/donations'))
  const flood = mine.byCampaign.find((x) => x.campaignId === 1)
  assert.equal(flood.youGave.avax, '4.5')
  assert.equal(flood.yourShareReleased.avax, '1.8') // 45% of 4 released
  assert.equal(flood.yourShareLocked.avax, '2.7') // 45% of 6 locked
})

test('a freeze at 30%, a second freeze, and the Rs-400-style refund of what is still locked', async () => {
  // Campaign 2 (seeded): proof is under objection; donor1 gave 1.5 of 3 = 50%.
  const o = (await ok(await api('POST', '/campaigns/2/milestones/current/objections', 'donor1'))).objections
  assert.equal(o.frozen, true)
  assert.equal(o.state, 'frozen')
  assert.equal((await ok(await api('GET', '/campaigns/2'))).campaign.rules.objectionWindowSeconds, 1800)
  await ok(await api('POST', '/demo/advance-time', null, { seconds: 1801 }))
  await fail(await api('POST', '/campaigns/2/milestones/current/release', 'donor1'), 422, 'NoProofPending')

  // New proof once; a second freeze makes the campaign refundable automatically.
  await ok(await api('POST', '/campaigns/2/milestones/current/proof', 'org', { label: 'Corrected invoice' }))
  const second = (await ok(await api('POST', '/campaigns/2/milestones/current/objections', 'donor3'))).objections
  assert.equal(second.campaignRefundableBySecondFreeze, true)
  const c = (await ok(await api('GET', '/campaigns/2'))).campaign
  assert.equal(c.status, 'refundable')
  assert.equal(c.refundReason, 'second_freeze')

  // Each donor gets their share of the locked balance.
  const r = await ok(await api('POST', '/campaigns/2/refunds', 'donor1'))
  assert.equal(r.refunded.avax, '1.5')
  await fail(await api('POST', '/campaigns/2/refunds', 'donor1'), 422, 'NothingToClaim')
  await fail(await api('POST', '/campaigns/1/refunds', 'donor1'), 422, 'NotRefundable')
})

test('with MySQL, the off-chain text and a copy of every event are in the database', { skip: !mysqlUrl && 'TEST_MYSQL_URL not set' }, async () => {
  const mysql = (await import('mysql2/promise')).default
  const conn = await mysql.createConnection(mysqlUrl)
  const [[c]] = await conn.query('SELECT title FROM campaigns WHERE id = 1')
  assert.equal(c.title, 'Flood relief, Dadu (demo)')
  const [[m]] = await conn.query('SELECT COUNT(*) AS n FROM milestones WHERE campaign_id = 1')
  assert.equal(Number(m.n), 2)
  await api('GET', '/ledger') // copies any new events
  const [[e]] = await conn.query("SELECT COUNT(*) AS n FROM chain_events WHERE network = 'local-simulated'")
  assert.ok(Number(e.n) > 10)
  const [[d]] = await conn.query('SELECT SUM(amount_avax) AS total FROM donations WHERE campaign_id = 1')
  assert.equal(Number(d.total), 10)
  await conn.end()
})

test('restarting the API on the same chain keeps the contract and its data', async () => {
  const again = await buildDemoApp({ rpcUrl: chain.rpcUrl, storeFile: join(dir, 'store.json'), mysqlUrl, rules: resolveRules() })
  assert.equal(again.demo.address, app.demo.address)
  const res = await again.inject({ method: 'GET', url: '/api/v1/campaigns/1' })
  assert.equal(res.json().campaign.title, 'Flood relief, Dadu (demo)')
  await again.close()
})

test('action requests may send a JSON content type with an empty body; bad JSON is a 400', async () => {
  const empty = await app.inject({ method: 'POST', url: '/api/v1/campaigns/1/milestones/current/release', headers: { 'content-type': 'application/json', 'x-demo-account': 'donor1' }, payload: '' })
  assert.notEqual(empty.statusCode, 400, empty.body)
  const bad = await app.inject({ method: 'POST', url: '/api/v1/campaigns/1/donations', headers: { 'content-type': 'application/json', 'x-demo-account': 'donor1' }, payload: '{nope' })
  assert.equal(bad.statusCode, 400)
})

test('unknown campaigns, bad hashes and unknown accounts are handled cleanly', async () => {
  await fail(await api('GET', '/campaigns/999'), 404)
  await fail(await api('GET', '/transactions/0x123'), 400)
  await fail(await api('GET', `/transactions/0x${'0'.repeat(64)}`), 404)
  await fail(await api('POST', '/campaigns/1/donations', 'nobody', { amountAvax: '1' }), 400)
  await fail(await api('POST', '/campaigns/1/donations', 'donor1', { amountAvax: '-1' }), 400)
})
