import { formatEther, keccak256, parseEther, toHex } from 'viem'
import { CHAIN_LABEL, read, send } from './chain.js'
import { badRequest, notFound } from '../lib/errors.js'

/**
 * Business layer for the hackathon demo. Every money rule (goal cap, freeze threshold,
 * snapshot, objection window, release order, refunds) is enforced by the contract; this
 * layer only shapes requests and turns contract state into readable records.
 */
const CAMPAIGN_STATUS = ['active', 'completed', 'refundable']
const REFUND_REASON = [null, 'cancelled', 'second_freeze', 'goal_not_met', 'completion_deadline_passed']
const MILESTONE_STATE = ['pending', 'proof_submitted', 'frozen', 'released']
const ORG_STATUS = ['none', 'pending', 'approved', 'suspended']

export const amount = (wei) => ({ wei: wei.toString(), avax: formatEther(wei) })
const iso = (seconds) => new Date(Number(seconds) * 1000).toISOString()

export function parseAvax(value) {
  if (typeof value !== 'string' && typeof value !== 'number') throw badRequest('Amounts are AVAX, as a string such as "2.5".')
  const s = String(value).trim()
  if (!/^\d+(\.\d{1,18})?$/.test(s)) throw badRequest(`"${s}" is not a valid AVAX amount.`)
  return parseEther(s)
}

// ─── Organisations ──────────────────────────────────────────────────────────────
export async function organisation(ctx, address) {
  const o = await read(ctx, 'getOrganisation', [address])
  const status = ORG_STATUS[Number(o.status)]
  if (status === 'none') return null
  const extra = ctx.store.data.orgs[address] ?? {}
  const persona = ctx.personas.find((p) => p.address === address)
  return { address, name: o.name, metadataURI: o.metadataURI, status, verified: status === 'approved', ...extra, demoAccount: persona?.id ?? null, chain: CHAIN_LABEL }
}

export async function organisations(ctx) {
  const events = await ctx.events()
  const addresses = [...new Set(events.filter((e) => e.type === 'OrgRegistered').map((e) => e.args.org))]
  return (await Promise.all(addresses.map((a) => organisation(ctx, a)))).filter(Boolean)
}

// ─── Campaigns ──────────────────────────────────────────────────────────────────
async function milestone(ctx, id, index, c) {
  const m = await read(ctx, 'getMilestone', [BigInt(id), BigInt(index)])
  const meta = ctx.store.data.campaigns[id]?.milestones?.[index] ?? {}
  const state = MILESTONE_STATE[Number(m.state)]
  const endsAt = m.proofSubmittedAt ? Number(m.proofSubmittedAt) + Number(c.objectionWindow) : null
  const destination = m.destination.toLowerCase()
  const persona = ctx.personas.find((p) => p.address === destination)
  return {
    index,
    title: meta.title ?? `Milestone ${index + 1}`,
    description: meta.description ?? null,
    amount: amount(m.amount),
    destination: { address: destination, label: persona?.label ?? null },
    state,
    freezeCount: Number(m.freezeCount),
    round: Number(m.round),
    proof: m.round > 0 ? { hash: m.proofHash, submittedAt: iso(m.proofSubmittedAt), ...(ctx.store.data.proofs[`${id}:${index}:${m.round}`] ?? {}) } : null,
    objectionWindowEndsAt: endsAt ? iso(endsAt) : null,
  }
}

export async function campaign(ctx, id) {
  if (!Number.isInteger(id) || id < 1) throw notFound('No campaign with that id.')
  const count = Number(await read(ctx, 'campaignCount'))
  if (id > count) throw notFound('No campaign with that id.')
  const c = await read(ctx, 'getCampaign', [BigInt(id)])
  const [status, reason] = await read(ctx, 'effectiveStatus', [BigInt(id)])
  const locked = await read(ctx, 'lockedBalance', [BigInt(id)])
  const meta = ctx.store.data.campaigns[id] ?? {}
  const milestones = []
  for (let i = 0; i < Number(c.milestoneCount); i++) milestones.push(await milestone(ctx, id, i, c))
  const org = await organisation(ctx, c.org.toLowerCase())
  return {
    id,
    title: meta.title ?? `Campaign #${id}`,
    description: meta.description ?? null,
    domain: meta.domain ?? null,
    district: meta.district ?? null,
    organisation: org ? { address: org.address, name: org.name, status: org.status } : { address: c.org.toLowerCase() },
    status: CAMPAIGN_STATUS[Number(status)],
    refundReason: REFUND_REASON[Number(reason)],
    // Kept separate on purpose: received ≠ locked ≠ released ≠ refunded.
    money: {
      goal: amount(c.goal),
      donated: amount(c.totalDonated),
      locked: amount(locked),
      released: amount(c.released),
      remainingToGoal: amount(c.goal - c.totalDonated),
      refundPool: amount(c.refundPool),
      refundsClaimed: amount(c.refundClaimed),
    },
    rules: {
      objectionWindowSeconds: Number(c.objectionWindow),
      freezeThresholdBps: Number(c.freezeThresholdBps),
      fundingDeadline: iso(c.fundingDeadline),
      completionDeadline: iso(c.completionDeadline),
    },
    currentMilestone: Number(c.nextMilestone) < milestones.length ? Number(c.nextMilestone) : null,
    milestones,
    chain: CHAIN_LABEL,
  }
}

export async function campaigns(ctx, { domain, status } = {}) {
  const count = Number(await read(ctx, 'campaignCount'))
  const list = []
  for (let id = 1; id <= count; id++) list.push(await campaign(ctx, id))
  return list.filter((c) => (!domain || c.domain === domain) && (!status || c.status === status))
}

export async function createCampaign(ctx, persona, body) {
  const now = Math.floor(Date.now() / 1000)
  const chainNow = Number((await ctx.pub.getBlock()).timestamp)
  const base = Math.max(now, chainNow) // the local chain's clock can be ahead after a time skip
  const params = {
    fundingDeadline: BigInt(base + Math.round(body.fundingDays * 86400)),
    completionDeadline: BigInt(base + Math.round(body.completionDays * 86400)),
    objectionWindow: BigInt(body.objectionWindowSeconds ?? Number(await read(ctx, 'minObjectionWindow'))),
    metadataHash: keccak256(toHex(JSON.stringify({ title: body.title, description: body.description ?? '', milestones: body.milestones }))),
    amounts: body.milestones.map((m) => parseAvax(m.amountAvax)),
    destinations: body.milestones.map((m) => resolveAddress(ctx, m.destination)),
  }
  const tx = await send(ctx, persona, 'createCampaign', [params])
  const id = Number(await read(ctx, 'campaignCount'))
  await ctx.store.update((d) => {
    d.campaigns[id] = {
      title: body.title,
      description: body.description ?? null,
      domain: body.domain ?? null,
      district: body.district ?? null,
      milestones: body.milestones.map((m) => ({ title: m.title, description: m.description ?? null })),
    }
  })
  return { id, tx }
}

/** A demo account id ("shop") or a 0x address. */
export function resolveAddress(ctx, value) {
  const persona = ctx.personas.find((p) => p.id === value)
  if (persona) return persona.address
  if (typeof value === 'string' && /^0x[0-9a-fA-F]{40}$/.test(value)) return value.toLowerCase()
  throw badRequest(`"${value}" is not a demo account id or a wallet address.`)
}

// ─── Objections ─────────────────────────────────────────────────────────────────
/** The objection tally for a milestone's current round, computed exactly as the contract does. */
export async function objections(ctx, id, index) {
  const c = await campaign(ctx, id)
  const m = c.milestones[index]
  if (!m) throw notFound('No milestone with that index.')
  const raw = await read(ctx, 'getMilestone', [BigInt(id), BigInt(index)])
  const snapshot = raw.snapshotTotal
  const votes = raw.freezeVotes
  const bps = BigInt(c.rules.freezeThresholdBps)
  // Frozen when votes × 10000 ≥ threshold × snapshot (contract: voteToFreeze).
  const required = (bps * snapshot + 9999n) / 10000n
  const events = (await ctx.events()).filter((e) => e.type === 'VoteCast' && e.campaignId === id && e.args.milestone === String(index) && e.args.round === String(m.round))
  const chainNow = Number((await ctx.pub.getBlock()).timestamp)
  const endsAt = m.objectionWindowEndsAt ? Date.parse(m.objectionWindowEndsAt) / 1000 : null
  return {
    campaignId: id,
    milestone: index,
    round: m.round,
    state: m.state,
    freezeCount: m.freezeCount,
    threshold: { bps: Number(bps), percent: Number(bps) / 100, basis: 'campaign donations at the moment proof was submitted' },
    snapshotTotal: amount(snapshot),
    requiredToFreeze: amount(required),
    freezeVotes: amount(votes),
    percentOfSnapshot: snapshot > 0n ? Number((votes * 10000n) / snapshot) / 100 : 0,
    // Frozen now, or frozen a second time (which ended the campaign: Q1, Q2).
    frozen: m.state === 'frozen',
    campaignRefundableBySecondFreeze: c.refundReason === 'second_freeze',
    windowOpen: m.state === 'proof_submitted' && endsAt !== null && chainNow < endsAt,
    windowEndsAt: m.objectionWindowEndsAt,
    secondsLeft: m.state === 'proof_submitted' && endsAt ? Math.max(0, endsAt - chainNow) : 0,
    voters: events.map((e) => ({ voter: e.args.voter, weight: e.args.weight, txHash: e.txHash, at: e.at })),
    chain: CHAIN_LABEL,
  }
}

// ─── History ────────────────────────────────────────────────────────────────────
export async function ledger(ctx, { campaignId, type, address, limit = 100 } = {}) {
  const a = address?.toLowerCase()
  const rows = (await ctx.events())
    .filter((e) => (!campaignId || e.campaignId === campaignId) && (!type || e.type === type) && (!a || JSON.stringify(e.args).toLowerCase().includes(a)))
    .reverse()
  return { data: rows.slice(0, Math.min(limit, 500)), total: rows.length, chain: CHAIN_LABEL }
}

export async function donationsOf(ctx, donor) {
  const d = donor.toLowerCase()
  const rows = (await ctx.events()).filter((e) => e.type === 'Donated' && e.args.donor === d)
  const byCampaign = new Map()
  for (const r of rows) byCampaign.set(r.campaignId, (byCampaign.get(r.campaignId) ?? 0n) + BigInt(r.args.amount.wei))
  const summary = []
  for (const [id, total] of byCampaign) {
    const c = await campaign(ctx, id)
    const donated = BigInt(c.money.donated.wei)
    const share = donated > 0n ? total : 0n
    summary.push({
      campaignId: id,
      title: c.title,
      youGave: amount(total),
      // Donations are pooled: a donor's money moves with the campaign in proportion.
      yourShareReleased: amount(donated > 0n ? (share * BigInt(c.money.released.wei)) / donated : 0n),
      yourShareLocked: amount(donated > 0n ? (share * BigInt(c.money.locked.wei)) / donated : 0n),
      claimableRefund: amount(await read(ctx, 'claimableRefund', [BigInt(id), d])),
      campaignStatus: c.status,
    })
  }
  return { donor: d, donations: rows.reverse(), byCampaign: summary, chain: CHAIN_LABEL }
}
