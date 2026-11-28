import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadConfig } from '../src/config.js'
import { buildApp } from '../src/app.js'

test('GET /health reports status and what is configured', async () => {
  const app = await buildApp(loadConfig({}))
  const res = await app.inject({ method: 'GET', url: '/health' })
  await app.close()

  assert.equal(res.statusCode, 200)
  const body = res.json()
  assert.equal(body.status, 'ok')
  assert.equal(body.network.chainId, 43113)
  assert.equal(body.contractDeployed, false)
  assert.equal(body.database, 'not configured')
})

test('CORS allows the frontend dev server', async () => {
  const app = await buildApp(loadConfig({}))
  const res = await app.inject({ method: 'GET', url: '/health', headers: { origin: 'http://localhost:5173' } })
  await app.close()
  assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:5173')
})

test('config rejects unknown networks and bad ports', () => {
  assert.throws(() => loadConfig({ CHAIN_NETWORK: 'mainnet' }), /Unknown CHAIN_NETWORK/)
  assert.throws(() => loadConfig({ PORT: 'abc' }), /PORT must be/)
})
