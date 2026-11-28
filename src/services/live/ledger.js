import * as api from '../demoApi.js'
import { getCampaigns } from './index.js'
import { amountNumber, campaignMap, dateLabel, shapeCampaign, shapeLedgerEvent, weekOf } from '../demoAdapter.js'
import { donationJourney } from '../journey.js'

export const EVENT_TYPES = {
  CampaignCreated: { label: 'Campaign created', plain: 'An organisation registered a campaign and its milestones with the contract.' },
  Donated: { label: 'Donation', plain: 'Money went from a donor’s wallet into the contract, where it is locked.' },
  ProofSubmitted: { label: 'Evidence submitted', plain: 'An organisation recorded the fingerprint of a receipt or photo for a milestone.' },
  VoteCast: { label: 'Freeze vote', plain: 'A donor to the campaign voted to freeze a milestone.' },
  MilestoneReleased: { label: 'Release', plain: 'The contract paid a milestone’s destination directly.' },
}

async function rows() {
  const [campaigns, ledger] = await Promise.all([getCampaigns(), api.getLedger({ limit: 500 })])
  const byId = campaignMap(campaigns)
  return (ledger.data ?? []).map((event) => shapeLedgerEvent(event, byId.get(event.campaignId)))
}

function matches(event, query) {
  if (!query) return true
  const hay = [event.tx, event.from, event.to, String(event.block), event.campaign?.title, event.campaign?.org?.name, event.args?.destination?.address ?? '']
    .join(' ')
    .toLowerCase()
  return hay.includes(query.toLowerCase())
}

export async function getLedger({ type = '', q = '', page = 1, pageSize = 25 } = {}) {
  const all = (await rows()).filter((e) => (!type || e.type === type) && matches(e, q.trim()))
  const slice = all.slice((page - 1) * pageSize, page * pageSize)
  return { rows: slice, total: all.length, page, pages: Math.max(1, Math.ceil(all.length / pageSize)) }
}

export async function getTransaction(hash) {
  const result = await api.getTransaction(hash)
  if (!result) return null
  const raw = result.events ?? []
  const campaigns = await getCampaigns()
  const byId = campaignMap(campaigns)
  const events = raw.map((event) => shapeLedgerEvent(event, byId.get(event.campaignId)))
  return {
    ...events[0],
    events,
    latestBlock: Math.max(...events.map((e) => e.block ?? 0)),
    source: 'demo-api',
  }
}

export async function getNetworkStats() {
  const [all, rules] = await Promise.all([rows(), api.getRules()])
  const count = (type) => all.filter((e) => e.type === type).length
  return {
    transactions: all.length,
    donations: count('Donated'),
    releases: count('MilestoneReleased'),
    evidence: count('ProofSubmitted'),
    votes: count('VoteCast'),
    latestBlock: all[0]?.block ?? 0,
    contract: rules.contract ?? '',
    wallets: new Set(all.filter((e) => e.type === 'Donated').map((e) => e.from)).size,
    chain: rules.chain ?? null,
  }
}

export async function getLatestDonations(campaignId, n = 5) {
  const all = await rows()
  return all
    .filter((e) => e.type === 'Donated' && e.campaignId === Number(campaignId))
    .slice(0, n)
    .map((e) => ({ donor: e.from, amount: amountNumber(e.args?.amount), tx: e.tx, at: dateLabel(e.at), source: 'demo-api' }))
}

export async function trackDonation(query) {
  const q = String(query ?? '').trim().toLowerCase()
  if (!q) return null

  let event
  if (api.isTxHash(q)) {
    const transaction = await getTransaction(q)
    event = transaction?.events?.find((e) => e.type === 'Donated') ?? null
  } else {
    const all = await rows()
    event = all.find((e) => e.type === 'Donated' && e.tx.toLowerCase() === q) ?? null
  }
  if (!event) return null

  const raw = await api.getCampaign(event.campaignId)
  const campaign = shapeCampaign(raw)
  const amount = amountNumber(event.args?.amount)
  const share = campaign?.money?.raised ? amount / campaign.money.raised : 0
  const donation = {
    amount,
    at: dateLabel(event.at),
    tx: event.tx,
    campaign,
    from: event.from,
    block: event.block,
    share,
    releasedShare: share * (campaign?.money?.released ?? 0),
    lockedShare: share * (campaign?.money?.locked ?? 0),
    source: 'demo-api',
  }
  return { ...donation, journey: donationJourney(donation) }
}

export async function getFlow({ domain = '' } = {}) {
  const campaigns = (await getCampaigns()).filter((c) => !domain || c.domain === domain)
  const ids = new Set(campaigns.map((c) => c.id))
  const ledger = await api.getLedger({ limit: 500 })
  const weeks = new Map()

  for (const event of ledger.data ?? []) {
    if (!ids.has(event.campaignId) || !['Donated', 'MilestoneReleased'].includes(event.type)) continue
    const week = weekOf(event.at)
    const row = weeks.get(week) ?? { week, donated: 0, released: 0, donations: 0 }
    if (event.type === 'Donated') {
      row.donated += amountNumber(event.args?.amount)
      row.donations += 1
    } else {
      row.released += amountNumber(event.args?.amount ?? event.args?.totalDonated)
    }
    weeks.set(week, row)
  }

  return { campaigns, series: [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week)) }
}

export async function trackerExamples() {
  const ledger = await api.getLedger({ type: 'Donated', limit: 500 })
  return [...new Set((ledger.data ?? []).map((e) => e.txHash))].slice(0, 3)
}
