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
 * Events emitted by contracts/contracts/Amanat.sol. The indexer and the ledger
 * UI key off these names. (Delivery-code events arrive with the supplier phase.)
 */
export const EVENT_NAMES = [
  'OrgRegistered',
  'OrgApproved',
  'OrgSuspended',
  'CampaignCreated',
  'MilestoneDefined',
  'Donated',
  'ProofSubmitted',
  'VoteCast',
  'MilestoneFrozen',
  'MilestoneReleased',
  'CampaignCompleted',
  'CampaignCancelled',
  'CampaignRefundable',
  'RecoveryDeposited',
  'Refunded',
  'CreditWithdrawn',
]

/**
 * Release rules approved by the owner on 28 Nov 2026 (docs/BACKEND_PLAN.md, F2 and F4).
 * The contract receives the window and threshold when it is deployed and can never
 * change them (G2), so these values matter at deployment time. Call resolveRules()
 * with configured overrides rather than reading these directly.
 */
export const DEFAULT_RULES = Object.freeze({
  profile: 'demo',
  // Minimum objection windows. A campaign may choose a longer window, never a shorter one (F4).
  objectionWindowSeconds: Object.freeze({ production: 48 * 60 * 60, demo: 2 * 60 }),
  freezeThresholdBps: 3000, // 30%, in basis points (10,000 = 100%)
  // F2: weighted freeze votes are compared with the campaign's total donations,
  // both snapshotted when the proof is submitted. Not configurable.
  freezeThresholdBasis: 'campaign_donated',
})

export const RULE_PROFILES = ['demo', 'production']

function positiveInt(value, name) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${name} must be a positive whole number, got "${value}"`)
  return n
}

/**
 * Combines the approved defaults with configured overrides and checks them.
 * Empty or missing overrides fall back to the defaults.
 *
 * @param {object} [o]
 * @param {'demo'|'production'} [o.profile]
 * @param {number|string} [o.objectionWindowProductionSeconds]
 * @param {number|string} [o.objectionWindowDemoSeconds]
 * @param {number|string} [o.freezeThresholdBps]  1–10000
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

  return Object.freeze({
    profile,
    objectionWindowSeconds: Object.freeze(windows),
    activeObjectionWindowSeconds: windows[profile],
    freezeThresholdBps: bps,
    freezeThresholdBasis: DEFAULT_RULES.freezeThresholdBasis,
  })
}

export function explorerTxUrl(hash, network = DEFAULT_NETWORK) {
  return `${NETWORKS[network].explorer}/tx/${hash}`
}

export function explorerAddressUrl(address, network = DEFAULT_NETWORK) {
  return `${NETWORKS[network].explorer}/address/${address}`
}
