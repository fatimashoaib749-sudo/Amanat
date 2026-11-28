/**
 * One place for facts every part of Amanat must agree on.
 * The frontend, the contracts workspace and the server all import from here,
 * so a network or event name is never spelled two different ways.
 */

export const NETWORKS = {
  fuji: {
    name: 'Avalanche Fuji testnet',
    chainId: 43113,
    rpcUrl: 'https://api.avax-test.network/ext/bc/C/rpc',
    explorer: 'https://testnet.snowtrace.io',
    currency: 'AVAX',
    faucet: 'https://core.app/tools/testnet-faucet/',
  },
}

export const DEFAULT_NETWORK = 'fuji'

/**
 * Events the Amanat contract is planned to emit (proposed; final list comes with Phase 1).
 * The indexer and the ledger UI key off these names.
 */
export const EVENT_NAMES = [
  'OrgRegistered',
  'OrgApproved',
  'CampaignCreated',
  'Donated',
  'ProofSubmitted',
  'VoteCast',
  'MilestoneReleased',
  'CampaignCancelled',
  'CodeRedeemed',
  'Refunded',
]

/**
 * PROPOSED DEFAULTS, not owner-approved decisions (see docs/BACKEND_PLAN.md, P4 and P5).
 * Nothing should read these directly: call resolveRules() with the configured
 * overrides so every value can be changed without editing code.
 */
export const DEFAULT_RULES = Object.freeze({
  profile: 'demo',
  objectionWindowSeconds: Object.freeze({ production: 48 * 60 * 60, demo: 2 * 60 }),
  freezeThresholdBps: 3000, // 30%, in basis points (10,000 = 100%)
  // What the threshold is measured against. Not finalised; see BACKEND_PLAN.md P4.
  freezeThresholdBasis: 'campaign_donated',
})

export const RULE_PROFILES = ['demo', 'production']

/**
 * campaign_donated: weighted freeze votes vs everything donated to the campaign (option A)
 * locked_at_proof:  weighted freeze votes vs the money still locked when proof was submitted (option B)
 * votes_cast:       share of the weight that actually voted (option C)
 */
export const FREEZE_THRESHOLD_BASES = ['campaign_donated', 'locked_at_proof', 'votes_cast']

function positiveInt(value, name) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${name} must be a positive whole number, got "${value}"`)
  return n
}

/**
 * Combines the proposed defaults with configured overrides and checks them.
 * Empty or missing overrides fall back to the defaults.
 *
 * @param {object} [o]
 * @param {'demo'|'production'} [o.profile]
 * @param {number|string} [o.objectionWindowProductionSeconds]
 * @param {number|string} [o.objectionWindowDemoSeconds]
 * @param {number|string} [o.freezeThresholdBps]  1–10000
 * @param {string} [o.freezeThresholdBasis]       one of FREEZE_THRESHOLD_BASES
 */
export function resolveRules(o = {}) {
  const given = (v) => v !== undefined && v !== null && v !== ''
  const profile = given(o.profile) ? o.profile : DEFAULT_RULES.profile
  if (!RULE_PROFILES.includes(profile)) throw new Error(`Rules profile must be one of ${RULE_PROFILES.join(', ')}, got "${profile}"`)

  const windows = {
    production: given(o.objectionWindowProductionSeconds)
      ? positiveInt(o.objectionWindowProductionSeconds, 'Production objection window')
      : DEFAULT_RULES.objectionWindowSeconds.production,
    demo: given(o.objectionWindowDemoSeconds)
      ? positiveInt(o.objectionWindowDemoSeconds, 'Demo objection window')
      : DEFAULT_RULES.objectionWindowSeconds.demo,
  }

  const bps = given(o.freezeThresholdBps) ? positiveInt(o.freezeThresholdBps, 'Freeze threshold') : DEFAULT_RULES.freezeThresholdBps
  if (bps > 10000) throw new Error(`Freeze threshold is in basis points and cannot exceed 10000, got ${bps}`)

  const basis = given(o.freezeThresholdBasis) ? o.freezeThresholdBasis : DEFAULT_RULES.freezeThresholdBasis
  if (!FREEZE_THRESHOLD_BASES.includes(basis)) throw new Error(`Freeze threshold basis must be one of ${FREEZE_THRESHOLD_BASES.join(', ')}, got "${basis}"`)

  return Object.freeze({
    profile,
    objectionWindowSeconds: Object.freeze(windows),
    activeObjectionWindowSeconds: windows[profile],
    freezeThresholdBps: bps,
    freezeThresholdBasis: basis,
    provisional: true, // flips only once the owner confirms P4 and P5
  })
}

export function explorerTxUrl(hash, network = DEFAULT_NETWORK) {
  return `${NETWORKS[network].explorer}/tx/${hash}`
}

export function explorerAddressUrl(address, network = DEFAULT_NETWORK) {
  return `${NETWORKS[network].explorer}/address/${address}`
}
