import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveRules, DEFAULT_RULES } from '@amanat/shared'
import { loadConfig } from '../src/config.js'

test('defaults are the proposed values and are marked provisional', () => {
  const r = resolveRules()
  assert.equal(r.objectionWindowSeconds.production, 48 * 60 * 60)
  assert.equal(r.objectionWindowSeconds.demo, 120)
  assert.equal(r.freezeThresholdBps, 3000)
  assert.equal(r.freezeThresholdBasis, 'campaign_donated')
  assert.equal(r.provisional, true)
})

test('every rule can be overridden from the environment', () => {
  const { rules } = loadConfig({
    RULES_PROFILE: 'production',
    OBJECTION_WINDOW_PRODUCTION_SECONDS: '86400',
    OBJECTION_WINDOW_DEMO_SECONDS: '60',
    FREEZE_THRESHOLD_BPS: '5000',
    FREEZE_THRESHOLD_BASIS: 'votes_cast',
  })
  assert.equal(rules.objectionWindowSeconds.production, 86400)
  assert.equal(rules.objectionWindowSeconds.demo, 60)
  assert.equal(rules.activeObjectionWindowSeconds, 86400)
  assert.equal(rules.freezeThresholdBps, 5000)
  assert.equal(rules.freezeThresholdBasis, 'votes_cast')
})

test('profile follows NODE_ENV unless set, and empty values fall back to defaults', () => {
  assert.equal(loadConfig({}).rules.activeObjectionWindowSeconds, 120)
  assert.equal(loadConfig({ NODE_ENV: 'production' }).rules.activeObjectionWindowSeconds, 48 * 60 * 60)
  assert.equal(loadConfig({ FREEZE_THRESHOLD_BPS: '' }).rules.freezeThresholdBps, 3000)
})

test('invalid rule values are rejected', () => {
  assert.throws(() => resolveRules({ freezeThresholdBps: 10001 }), /cannot exceed 10000/)
  assert.throws(() => resolveRules({ freezeThresholdBps: '0' }), /positive whole number/)
  assert.throws(() => resolveRules({ objectionWindowDemoSeconds: '1.5' }), /positive whole number/)
  assert.throws(() => resolveRules({ profile: 'staging' }), /Rules profile/)
  assert.throws(() => resolveRules({ freezeThresholdBasis: 'wallets' }), /basis must be one of/)
})

test('defaults cannot be changed at runtime', () => {
  assert.throws(() => { 'use strict'; DEFAULT_RULES.freezeThresholdBps = 1 }, TypeError)
})
