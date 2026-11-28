import { shortHash } from '../lib/format.js'
import { getCampaign, getDemoAccounts, getDonations, getLedger, getTransaction, isTxHash } from './demoApi.js'

const EVENT_LABELS = {
  CampaignCreated: 'Campaign created',
  MilestoneDefined: 'Milestone defined',
  Donated: 'Donation',
  ProofSubmitted: 'Proof submitted',
  VoteCast: 'Freeze vote',
  MilestoneFrozen: 'Milestone frozen',
  MilestoneReleased: 'Milestone released',
  CampaignCompleted: 'Campaign completed',
  CampaignCancelled: 'Campaign cancelled',
  CampaignRefundable: 'Campaign refundable',
  Refunded: 'Refund',
  RecoveryDeposited: 'Recovery deposited',
}

function humanise(value) {
  return String(value ?? '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase())
}

export function eventLabel(type) {
  return EVENT_LABELS[type] ?? humanise(type) ?? 'Contract event'
}

export function formatAt(at) {
  if (!at || typeof at !== 'string') return null
  const time = Date.parse(at)
  if (!Number.isFinite(time)) return null
  return `${new Date(time).toISOString().slice(0, 19).replace('T', ' ')} UTC`
}

const amountAvax = (value) => {
  if (!value) return null
  return typeof value === 'object' ? (value.avax ?? null) : String(value)
}

const eventTime = (event) => (Number.isFinite(Date.parse(event?.at ?? '')) ? Date.parse(event.at) : 0)

export function compareEvents(a, b) {
  return (eventTime(a) - eventTime(b)) || (Number(a?.blockNumber ?? 0) - Number(b?.blockNumber ?? 0)) || (Number(a?.logIndex ?? 0) - Number(b?.logIndex ?? 0))
}

function chainOf(...values) {
  return values.find((value) => value && typeof value === 'object') ?? null
}

function eventMention(event) {
  if (!event) return ''
  const args = event.args ?? {}
  const parts = []
  if (args.amount) parts.push(`${amountAvax(args.amount)} AVAX`)
  if (args.milestone !== undefined) parts.push(`milestone ${Number(args.milestone) + 1}`)
  if (args.donor) parts.push(`from ${shortHash(args.donor)}`)
  if (args.voter) parts.push(`by ${shortHash(args.voter)}`)
  if (args.destination) parts.push(`to ${shortHash(args.destination)}`)
  if (args.proofHash) parts.push(`proof ${shortHash(args.proofHash)}`)
  if (args.freezeVotes) parts.push(`${amountAvax(args.freezeVotes)} AVAX voted`)
  return parts.join(' · ')
}

function onMilestone(event, milestone) {
  if (!event || !milestone || event.args?.milestone === undefined) return false
  if (Number(event.args.milestone) !== Number(milestone.index)) return false
  if (event.args.round === undefined || milestone.round === undefined) return true
  return Number(event.args.round) === Number(milestone.round)
}

export function buildStages({ donated, campaign, ledger }) {
  const events = [...(ledger?.data ?? [])].sort(compareEvents)
  const donation = donated ?? events.find((event) => event.type === 'Donated') ?? null
  const proof = events.find((event) => event.type === 'ProofSubmitted') ?? null
  const objection = events.find((event) => event.type === 'VoteCast' || event.type === 'MilestoneFrozen') ?? null
  const release = events.find((event) => event.type === 'MilestoneReleased') ?? null
  const make = (key, name, record, detail, pending) => ({
    key,
    title: record ? name : 'Not recorded yet',
    detail: record ? detail(record) : `${name}: ${pending}`,
    done: Boolean(record),
    at: record?.at ?? null,
    hash: record?.txHash ?? null,
    chain: record?.chain ?? campaign?.chain ?? null,
    record,
  })

  return [
    make('donation', 'Donation', donation, (e) => `${eventLabel(e.type)} · ${eventMention(e)}`, 'no Donated event was returned.'),
    make('contract', 'Contract', donation, () => 'Funds were received and locked by the contract in the donation transaction.', 'no contract record was returned.'),
    make('milestone', 'Milestone', objection ?? proof, (e) => `${eventLabel(e.type)} · ${eventMention(e)}`, 'no proof or objection event was returned.'),
    make('destination', 'Destination', release, (e) => `${eventLabel(e.type)} · ${eventMention(e)}`, 'no release event was returned.'),
  ]
}

export function buildSteps({ donated, campaign, ledger, chain }) {
  const events = [...(ledger?.data ?? [])].sort(compareEvents)
  const milestones = campaign?.milestones ?? []
  const steps = []

  const recorded = (event, status, title, detail) => {
    steps.push({
      title,
      detail,
      at: event.at ?? null,
      hash: event.txHash ?? null,
      status,
      done: true,
      chain: event.chain ?? chain ?? null,
      sample: false,
    })
  }

  const pending = (detail) => {
    steps.push({ title: 'Not recorded yet', detail, at: null, hash: null, status: 'pending', done: false, chain, sample: false })
  }

  if (donated) {
    recorded(donated, 'donated', 'Donation received by contract', `${eventMention(donated)}. Received and locked in the contract by this transaction.`)
  } else {
    pending('No Donated event was found for this reference.')
  }

  let anyRelease = false
  for (const milestone of milestones) {
    const label = `Milestone ${Number(milestone.index) + 1}`
    const proof = events.find((event) => event.type === 'ProofSubmitted' && onMilestone(event, milestone))
    const objections = events.filter((event) => event.type === 'VoteCast' && onMilestone(event, milestone))
    const freezes = events.filter((event) => event.type === 'MilestoneFrozen' && onMilestone(event, milestone))
    const release = events.find((event) => event.type === 'MilestoneReleased' && onMilestone(event, milestone))

    if (proof) recorded(proof, 'proof_submitted', `${label}: proof submitted`, `Fingerprint ${shortHash(proof.args?.proofHash)}. ${eventMention(proof)}`)
    for (const event of [...objections, ...freezes]) {
      recorded(event, event.type, event.type === 'VoteCast' ? `${label}: freeze vote` : `${label}: frozen by donors`, eventMention(event))
    }
    if (release) {
      anyRelease = true
      recorded(release, 'released', `${label}: paid to destination`, `${milestone.title ?? ''} · ${eventMention(release)}`.trim())
    }
    if (!proof && !objections.length && !freezes.length && !release) {
      pending(`${label} (${milestone.title ?? 'untitled'}) has no proof, objection or release event in the returned ledger.`)
    }
  }

  if (!anyRelease) pending('No destination payment has been recorded for this campaign.')
  return steps
}

function assemble({ txHash, donated, campaign, ledger, events, chain, donor }) {
  const seen = new Map()
  for (const event of [...(events ?? []), ...(ledger?.data ?? [])]) {
    seen.set(`${event.txHash ?? ''}:${event.logIndex ?? ''}`, event)
  }
  const records = [...seen.values()].sort((a, b) => -compareEvents(a, b))
  return {
    txHash,
    donated,
    campaign,
    donor: donor ?? null,
    chain: chainOf(chain, campaign?.chain, ledger?.chain, records[0]?.chain),
    records,
    stages: buildStages({ donated, campaign, ledger }),
    steps: buildSteps({ donated, campaign, ledger, chain: chainOf(chain, campaign?.chain, ledger?.chain) }),
  }
}

async function loadByHash(hash) {
  let tx
  try {
    tx = await getTransaction(hash)
  } catch (error) {
    if (error?.status === 404 || error?.status === 400) return null
    throw error
  }
  if (!tx) return null

  const events = tx.events ?? []
  const donated = events.find((event) => event.type === 'Donated') ?? null
  if (!donated) return { txHash: tx.txHash, chain: tx.chain, donated: null, campaign: null, records: events, stages: [], steps: [] }

  const campaignId = donated.campaignId
  const [campaign, ledger] = await Promise.all([
    getCampaign(Number(campaignId)),
    getLedger({ campaignId, limit: 500 }),
  ])

  return assemble({ txHash: tx.txHash, donated, campaign, ledger, events, chain: tx.chain })
}

export async function loadTrack(query) {
  const value = String(query ?? '').trim()
  if (!value) return null
  if (isTxHash(value)) return loadByHash(value.toLowerCase())

  let accounts
  try {
    accounts = await getDemoAccounts()
  } catch (error) {
    if (error?.status === 404 || error?.status === 400) return null
    throw error
  }

  const account = accounts.data.find((persona) =>
    persona.id?.toLowerCase() === value.toLowerCase() || persona.address?.toLowerCase() === value.toLowerCase())
  if (!account) return null

  const donations = await getDonations(account.address)
  const rows = (donations.donations ?? []).filter((event) => event.type === 'Donated').sort((a, b) => -compareEvents(a, b))
  if (!rows.length) return { donor: account, chain: chainOf(donations.chain, accounts.chain), donated: null, campaign: null, records: [], stages: [], steps: [] }
  return loadByHash(rows[0].txHash)
}
