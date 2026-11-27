/*
 * Portal data, from the SAMPLE adapter. Later these map to contract reads
 * (donations, votes, releases) and an off-chain store (applications, audits).
 */
import { CAMPAIGNS, ORGANISATIONS, fakeTx } from './mock/data.js'
import { DONOR_DONATIONS, FREEZE_TALLY, APPLICATION_DOCS, AUDITS } from './mock/portal.js'
import { summariseCampaign } from './money.js'
import { donationJourney } from './journey.js'

const delay = (v) => new Promise((r) => setTimeout(() => r(v), 120))
const full = (c) => ({ ...c, org: ORGANISATIONS.find((o) => o.id === c.orgId), money: summariseCampaign(c) })
const byId = (id) => {
  const c = CAMPAIGNS.find((x) => x.id === id)
  return c && full(c)
}

/* ---------- Donor ---------- */

/**
 * Donations are pooled, so a donor's money moves with the campaign as a whole.
 * We show their proportional share of what was released and what is locked.
 */
function withShare(d) {
  const c = byId(d.campaignId)
  const share = d.amount / c.raised
  return { ...d, campaign: c, share, releasedShare: share * c.money.released, lockedShare: share * c.money.locked }
}

export function getDonorDonations() {
  return delay(DONOR_DONATIONS.map(withShare).sort((a, b) => b.at.localeCompare(a.at)))
}

export function getDonorDonation(id) {
  const d = DONOR_DONATIONS.find((x) => x.id === id)
  return delay(d ? { ...withShare(d), journey: donationJourney(withShare(d)) } : null)
}

export function getDonorObjections() {
  const mine = new Map()
  for (const d of DONOR_DONATIONS) mine.set(d.campaignId, (mine.get(d.campaignId) ?? 0) + d.amount)
  const out = []
  for (const [cid, amount] of mine) {
    const c = byId(cid)
    for (const m of c.milestones) {
      if (m.state === 'objection_open' || m.state === 'frozen') {
        out.push({ campaign: c, milestone: m, myAmount: amount, weight: amount / c.raised, tally: FREEZE_TALLY[`${cid}:${m.index}`] ?? 0, open: m.state === 'objection_open' })
      }
    }
  }
  return delay(out)
}

export function getDonorRefunds() {
  return delay(
    DONOR_DONATIONS.map(withShare)
      .filter((d) => d.campaign.milestones.some((m) => m.state === 'frozen'))
      .map((d) => ({ ...d, frozen: d.campaign.milestones.filter((m) => m.state === 'frozen') })),
  )
}

/* ---------- Organisation ---------- */

export function getOrgDashboard(orgId) {
  const org = ORGANISATIONS.find((o) => o.id === orgId)
  return delay({ org, campaigns: CAMPAIGNS.filter((c) => c.orgId === orgId).map(full) })
}

export function getOrgCampaign(orgId, id) {
  const c = byId(id)
  return delay(c && c.orgId === orgId ? c : null)
}

/* ---------- Admin ---------- */

export function getApplications() {
  return delay(
    ORGANISATIONS.filter((o) => o.verification === 'org_pending').map((o) => ({ ...o, docs: APPLICATION_DOCS[o.id] ?? [] })),
  )
}

export function getAllCampaigns() {
  return delay(CAMPAIGNS.map(full))
}

export function getFrozenCases() {
  return delay(
    CAMPAIGNS.map(full).flatMap((c) =>
      c.milestones.filter((m) => m.state === 'frozen').map((m) => ({ campaign: c, milestone: m, tally: FREEZE_TALLY[`${c.id}:${m.index}`] })),
    ),
  )
}

export function getRoleAssignments(demoWallets) {
  return delay([
    { wallet: demoWallets.admin, role: 'Administrator', holder: 'Amanat team (demo)' },
    { wallet: demoWallets.auditor, role: 'Auditor', holder: 'Demo auditor' },
    ...ORGANISATIONS.filter((o) => o.verification === 'org_verified').map((o) => ({ wallet: o.wallet, role: 'Organisation', holder: o.name })),
  ])
}

/** Platform activity derived from the sample records, newest first. */
export function getActivity() {
  const ev = []
  for (const o of ORGANISATIONS) {
    ev.push({ at: o.joined, kind: 'Application received', who: o.name, source: 'neutral' })
    if (o.verifiedOn) ev.push({ at: o.verifiedOn, kind: 'Organisation verified', who: o.name, source: 'attested' })
  }
  for (const c of CAMPAIGNS) {
    ev.push({ at: c.createdAt, kind: 'Campaign created', who: c.title, source: 'chain', tx: fakeTx(c.id + ':create') })
    for (const m of c.milestones) {
      if (m.proof) ev.push({ at: m.proof.submittedAt, kind: `Evidence submitted (M${m.index})`, who: c.title, source: 'evidence', tx: m.proof.tx })
      if (m.releasedAt) ev.push({ at: m.releasedAt, kind: `Milestone ${m.index} released`, who: `${c.title} → ${m.destination.name}`, source: 'chain', tx: m.releaseTx })
      if (m.frozenAt) ev.push({ at: m.frozenAt, kind: `Milestone ${m.index} frozen`, who: c.title, source: 'problem' })
    }
    if (c.audit?.completedOn) ev.push({ at: c.audit.completedOn, kind: 'Audit signed off', who: c.title, source: 'attested' })
  }
  return delay(ev.sort((a, b) => b.at.localeCompare(a.at)))
}

/* ---------- Auditor ---------- */

export function getAuditQueue() {
  return delay(
    CAMPAIGNS.filter((c) => c.status === 'completed').map((c) => ({ ...full(c), assignment: AUDITS[c.id] })),
  )
}

export function getAuditCase(id) {
  const c = CAMPAIGNS.find((x) => x.id === id && x.status === 'completed')
  return delay(c ? { ...full(c), assignment: AUDITS[c.id] } : null)
}
