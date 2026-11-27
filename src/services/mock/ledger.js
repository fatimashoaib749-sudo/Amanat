/*
 * SAMPLE LEDGER. A simulated record of the events the planned contract would
 * emit (PROJECT_CONTEXT.md §5.5): CampaignCreated, Donated, ProofSubmitted,
 * VoteCast, MilestoneReleased. It is generated deterministically from the
 * sample campaigns so that every total agrees: the Donated events of a
 * campaign add up exactly to its `raised` amount.
 *
 * Block numbers are simulated (about one block every 2 seconds, as on
 * Avalanche). Nothing here happened on any blockchain.
 */
import { CAMPAIGNS, ORGANISATIONS, SAMPLE_CONTRACT, fakeTx, fakeAddr } from './data.js'
import { DONOR_DONATIONS, FREEZE_TALLY } from './portal.js'

const DEMO_DONOR = fakeAddr('demo-donor')
const T0 = Date.parse('2026-09-01T00:00:00Z')
const LEDGER_END = '2026-11-27 23:00'

const toMs = (s) => Date.parse(s.replace(' ', 'T') + ':00Z')
const fmt = (ms) => new Date(ms).toISOString().slice(0, 16).replace('T', ' ')
export const blockAt = (ms) => 38_000_000 + Math.floor((ms - T0) / 2000)

function rng(seed) {
  let a = 0
  for (const ch of seed) a = (Math.imul(a ^ ch.charCodeAt(0), 2654435761) + 1) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const round2 = (n) => Math.round(n * 100) / 100

function campaignDonations(c) {
  const r = rng(c.id)
  const mine = DONOR_DONATIONS.filter((d) => d.campaignId === c.id)
  const others = c.donors - mine.length
  const rest = round2(c.raised - mine.reduce((a, d) => a + d.amount, 0))

  // Skewed amounts: many small gifts, a few large ones; scaled to match `raised` exactly.
  const w = Array.from({ length: others }, () => 0.15 + r() ** 3 * 6)
  const W = w.reduce((a, x) => a + x, 0)
  const amounts = w.map((x) => Math.max(0.01, round2((rest * x) / W)))
  amounts[amounts.length - 1] = round2(rest - amounts.slice(0, -1).reduce((a, x) => a + x, 0))

  // Donations arrive early-weighted, and before the first release for completed campaigns.
  const start = toMs(c.createdAt + ' 09:00')
  const firstRelease = c.milestones.find((m) => m.releasedAt)?.releasedAt
  const end = c.status === 'completed' && firstRelease ? toMs(firstRelease) - 3600_000 : toMs(LEDGER_END)

  const list = amounts.map((amount, i) => ({
    donor: fakeAddr(`${c.id}:donor:${i}`),
    amount,
    ms: start + (end - start) * r() ** 2,
    tx: fakeTx(`${c.id}:donation:${i}`),
  }))
  for (const d of mine) list.push({ donor: DEMO_DONOR, amount: d.amount, ms: toMs(d.at), tx: d.tx, donationId: d.id })
  return list.sort((a, b) => a.ms - b.ms)
}

function build() {
  const events = []
  const push = (e) => events.push({ ...e, at: fmt(e.ms), block: blockAt(e.ms), source: 'sample' })

  for (const c of CAMPAIGNS) {
    const org = ORGANISATIONS.find((o) => o.id === c.orgId)
    push({
      type: 'CampaignCreated', ms: toMs(c.createdAt + ' 08:30'), tx: fakeTx(c.id + ':create'),
      from: org.wallet, to: SAMPLE_CONTRACT.address, value: 0, campaignId: c.id,
      args: { goal: c.goal, milestones: c.milestones.length },
    })

    const dons = campaignDonations(c)
    for (const d of dons) {
      push({ type: 'Donated', ms: d.ms, tx: d.tx, from: d.donor, to: SAMPLE_CONTRACT.address, value: d.amount, campaignId: c.id, donationId: d.donationId })
    }

    for (const m of c.milestones) {
      if (m.proof) {
        push({
          type: 'ProofSubmitted', ms: toMs(m.proof.submittedAt), tx: m.proof.tx, from: org.wallet, to: SAMPLE_CONTRACT.address,
          value: 0, campaignId: c.id, args: { milestone: m.index, proofHash: m.proof.hash },
        })
      }
      const tally = FREEZE_TALLY[`${c.id}:${m.index}`]
      if (tally && m.proof) {
        // Largest donors vote first until the sample tally is reached.
        const byDonor = new Map()
        for (const d of dons) byDonor.set(d.donor, (byDonor.get(d.donor) ?? 0) + d.amount)
        const voters = [...byDonor].filter(([w]) => w !== DEMO_DONOR).sort((a, b) => b[1] - a[1])
        const t0 = toMs(m.proof.submittedAt)
        // Votes fall inside the objection window, never after the freeze or the end of the sample ledger.
        const tEnd = Math.min(m.frozenAt ? toMs(m.frozenAt) : Infinity, toMs(LEDGER_END))
        const chosen = []
        let weight = 0
        for (const v of voters) {
          if (weight >= tally * c.raised) break
          weight += v[1]
          chosen.push(v)
        }
        chosen.forEach(([wallet, amt], n) => {
          push({
            type: 'VoteCast', ms: t0 + ((tEnd - t0) * (n + 1)) / (chosen.length + 1), tx: fakeTx(`${c.id}:vote:${m.index}:${wallet}`),
            from: wallet, to: SAMPLE_CONTRACT.address, value: 0, campaignId: c.id, args: { milestone: m.index, weight: round2(amt) },
          })
        })
      }
      if (m.releasedAt) {
        push({
          type: 'MilestoneReleased', ms: toMs(m.releasedAt), tx: m.releaseTx, from: SAMPLE_CONTRACT.address, to: m.destination.wallet,
          value: m.amount, campaignId: c.id, args: { milestone: m.index, destination: m.destination.name },
        })
      }
    }
  }
  return events.sort((a, b) => b.ms - a.ms)
}

export const LEDGER = build()
