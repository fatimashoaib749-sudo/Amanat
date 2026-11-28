import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { loadConfig } from '../src/config.js'
import { buildApp } from '../src/app.js'
import { createPrisma } from '../src/db/client.js'
import { closeAll, makeApp } from './helpers.js'

const { app } = await makeApp()
after(async () => {
  await app.close()
  await closeAll()
})

test('GET /health reports status, database and what is configured', async () => {
  const res = await app.inject({ method: 'GET', url: '/health' })
  assert.equal(res.statusCode, 200)
  const body = res.json()
  assert.equal(body.status, 'ok')
  assert.equal(body.database, 'ok')
  assert.equal(body.network.chainId, 43113)
  assert.equal(body.contractDeployed, false)
  assert.ok(res.headers['x-request-id'])
})

test('GET /health reports an unreachable database with 503', async () => {
  const broken = createPrisma('postgresql://nobody:wrong@127.0.0.1:1/none')
  const bad = await buildApp(loadConfig({ NODE_ENV: 'test' }), { prisma: broken, mailer: { send: async () => ({}) } })
  const res = await bad.inject({ method: 'GET', url: '/health' })
  await bad.close()
  await broken.$disconnect()
  assert.equal(res.statusCode, 503)
  assert.equal(res.json().database, 'unreachable')
})

test('CORS allows the frontend dev server and security headers are set', async () => {
  const res = await app.inject({ method: 'GET', url: '/health', headers: { origin: 'http://localhost:5173' } })
  assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:5173')
  assert.equal(res.headers['x-content-type-options'], 'nosniff')
})

test('unknown endpoints return the standard error shape', async () => {
  const res = await app.inject({ method: 'GET', url: '/api/v1/nope' })
  assert.equal(res.statusCode, 404)
  assert.equal(res.json().error.code, 'NOT_FOUND')
  assert.ok(res.json().error.requestId)
})

test('config rejects unknown networks and bad ports', () => {
  assert.throws(() => loadConfig({ CHAIN_NETWORK: 'mainnet' }), /Unknown CHAIN_NETWORK/)
  assert.throws(() => loadConfig({ PORT: 'abc' }), /PORT must be/)
  assert.throws(() => loadConfig({ SESSION_TTL_HOURS: '-1' }), /SESSION_TTL_HOURS/)
})

test('buildApp refuses to start without a database client', async () => {
  await assert.rejects(() => buildApp(loadConfig({})), /database client/)
})
