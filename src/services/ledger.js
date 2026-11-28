/*
 * Ledger reads. Sample data by default; with VITE_DATA_SOURCE=demo the same
 * shapes come from contract events fetched through the demo API.
 */
import { LEDGER } from './mock/ledger.js'
import { CAMPAIGNS, ORGANISATIONS, SAMPLE_CONTRACT } from './mock/data.js'
import { summariseCampaign } from './money.js'
import { donationJourney } from './journey.js'
import { isDemoEnabled } from './demoApi.js'
import * as live from './live/ledger.js'

const delay = (v) => new Promise((r) => setTimeout(() => r(v), 120))
const campaignOf = (id) => {
  const c = CAMPAIGNS.find((x) => x.id === id)
  return c && { ...c, org: ORGANISATIONS.find((o) => o.id === c.orgId), money: summariseCampaign(c) }
}

export const EVENT_TYPES = {
  CampaignCreated: { label: 'Campaign created', plain: 'An organisation registered a campaign and its milestones with the contract.' },
  Donated: { label: 'Donation', plain: 'Money went from a donor’s wallet into the contract, where it is locked.' },
  ProofSubmitted: { label: 'Evidence submitted', plain: 'An organisation recorded the fingerprint of a receipt or photo for a milestone.' },
  VoteCast: { label: 'Freeze vote', plain: 'A donor to the campaign voted to freeze this milestone.' },
  MilestoneReleased: { label: 'Release', plain: 'The contract paid a milestone’s destination directly.' },
}

function matches(e, q) {
  if (!q) return true
  const c = campaignOf(e.campaignId)
  const hay = [e.tx, e.from, e.to, String(e.block), c?.title, c?.org?.name, e.args?.destination ?? ''].join(' ').toLowerCase()
  return hay.includes(q.toLowerCase())
}

export function getLedger(query = {}) {
  if (isDemoEnabled()) return live.getLedger(query)
  const { type = '', q = '', page = 1, pageSize = 25 } = query
  const all = LEDGER.filter((e) => (!type || e.type === type) && matches(e, q.trim()))
  const rows = all.slice((page - 1) * pageSize, page * pageSize).map((e) => ({ ...e, campaign: campaignOf(e.campaignId) }))
  return delay({ rows, total: all.length, page, pages: Math.max(1, Math.ceil(all.length / pageSize)) })
}

export function getTransaction(hash) {
  if (isDemoEnabled()) return live.getTransaction(hash)
  const h = hash.toLowerCase()
  const e = LEDGER.find((x) => x.tx.toLowerCase() === h)
  return delay(e ? { ...e, campaign: campaignOf(e.campaignId), latestBlock: LEDGER[0].block } : null)
}

export function getNetworkStats() {
  if (isDemoEnabled()) return live.getNetworkStats()
  const count = (t) => LEDGER.filter((e) => e.type === t).length
  return delay({
    transactions: LEDGER.length,
    donations: count('Donated'),
    releases: count('MilestoneReleased'),
    evidence: count('ProofSubmitted'),
    votes: count('VoteCast'),
    latestBlock: LEDGER[0].block,
    contract: SAMPLE_CONTRACT,
    wallets: new Set(LEDGER.filter((e) => e.type === 'Donated').map((e) => e.from)).size,
  })
}

export function getLatestDonations(campaignId, n = 5) {
  if (isDemoEnabled()) return live.getLatestDonations(campaignId, n)
  return LEDGER.filter((e) => e.type === 'Donated' && e.campaignId === campaignId)
    .slice(0, n)
    .map((e) => ({ donor: e.from, amount: e.value, tx: e.tx, at: e.at, source: 'sample' }))
}

/** Find a donation by transaction hash (or demo donation id) for the public tracker. */
export function trackDonation(query) {
  if (isDemoEnabled()) return live.trackDonation(query)
  const q = query.trim().toLowerCase()
  const e = LEDGER.find((x) => x.type === 'Donated' && (x.tx.toLowerCase() === q || x.donationId?.toLowerCase() === q))
  if (!e) return delay(null)
  const campaign = campaignOf(e.campaignId)
  const d = { amount: e.value, at: e.at, tx: e.tx, campaign }
  const share = e.value / campaign.raised
  return delay({ ...d, from: e.from, block: e.block, share, releasedShare: share * campaign.money.released, lockedShare: share * campaign.money.locked, journey: donationJourney(d) })
}

/**
 * Everything the Transparency page draws, for one cause or all of them.
 * Weekly series come straight from ledger events, so charts and tables agree.
 */
export function getFlow(filters = {}) {
  if (isDemoEnabled()) return live.getFlow(filters)
  const { domain = '' } = filters
  const campaigns = CAMPAIGNS.filter((c) => !domain || c.domain === domain).map((c) => campaignOf(c.id))
  const ids = new Set(campaigns.map((c) => c.id))

  const weekOf = (ms) => {
    const d = new Date(ms)
    d.setUTCHours(0, 0, 0, 0)
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)) // Monday
    return d.toISOString().slice(0, 10)
  }
  const weeks = new Map()
  for (const e of LEDGER) {
    if (!ids.has(e.campaignId) || !['Donated', 'MilestoneReleased'].includes(e.type)) continue
    const w = weekOf(e.ms)
    const row = weeks.get(w) ?? { week: w, donated: 0, released: 0, donations: 0 }
    if (e.type === 'Donated') { row.donated += e.value; row.donations += 1 } else row.released += e.value
    weeks.set(w, row)
  }
  const series = [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week))
  return delay({ campaigns, series })
}

/** A few real-looking examples to try in the tracker, all from the sample ledger. */
export function trackerExamples() {
  if (isDemoEnabled()) return live.trackerExamples()
  return [...new Set(CAMPAIGNS.map((c) => c.id))].slice(0, 3).map((id) => LEDGER.find((e) => e.type === 'Donated' && e.campaignId === id).tx)
}
