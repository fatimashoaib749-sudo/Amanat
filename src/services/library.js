/*
 * The Transparency & Impact Library: every record Amanat can show for a
 * campaign, derived from the same sample data as the rest of the site.
 * Record kinds: report, financial, evidence, transaction, audit, outcome.
 */
import { CAMPAIGNS, ORGANISATIONS } from './mock/data.js'
import { LEDGER } from './mock/ledger.js'
import { summariseCampaign } from './money.js'

const delay = (v) => new Promise((r) => setTimeout(() => r(v), 120))

export const RECORD_KINDS = {
  report: 'Campaign report',
  financial: 'Financial record',
  evidence: 'Expenditure evidence',
  transaction: 'Transaction reference',
  audit: 'Audit report',
  outcome: 'Project update',
}

export function getLibrary() {
  const out = []
  for (const raw of CAMPAIGNS) {
    const c = { ...raw, org: ORGANISATIONS.find((o) => o.id === raw.orgId), money: summariseCampaign(raw) }
    const base = { campaign: c }
    const reviewed = c.audit?.status === 'audit_passed'

    out.push({ ...base, id: `${c.id}:report`, kind: 'report', title: `Campaign summary: ${c.title}`, date: c.createdAt,
      body: `${c.milestones.length} milestones, goal ${c.goal} AVAX. Generated from the campaign record.`, download: 'summary' })
    out.push({ ...base, id: `${c.id}:fin`, kind: 'financial', title: `Contract transactions: ${c.title}`, date: c.createdAt,
      body: 'Every donation, evidence submission, vote and release recorded for this campaign.', download: 'transactions' })

    for (const m of c.milestones) {
      if (m.proof) {
        out.push({ ...base, id: `${c.id}:ev:${m.index}`, kind: 'evidence', title: m.proof.label, date: m.proof.submittedAt.slice(0, 10),
          body: `Milestone ${m.index}: ${m.title}. Paid to ${m.destination.name} only if released.`, hash: m.proof.hash, tx: m.proof.tx,
          review: reviewed ? 'evidence_reviewed' : 'proof_submitted' })
      }
      if (m.releaseTx) {
        out.push({ ...base, id: `${c.id}:rel:${m.index}`, kind: 'transaction', title: `Release of milestone ${m.index} to ${m.destination.name}`, date: m.releasedAt.slice(0, 10),
          body: `${m.amount} AVAX paid directly by the contract.`, tx: m.releaseTx })
      }
    }
    if (c.audit && c.audit.status !== 'audit_pending') {
      out.push({ ...base, id: `${c.id}:audit`, kind: 'audit', title: `Audit report: ${c.title}`, date: c.audit.completedOn ?? '',
        body: c.audit.report, auditor: c.audit.by, findings: c.audit.findings ?? [] })
    }
    for (const u of c.updates) {
      out.push({ ...base, id: `${c.id}:u:${u.date}:${u.text.slice(0, 12)}`, kind: 'outcome', title: u.text, date: u.date, body: `Posted by ${c.org.name}. Not independently verified.` })
    }
  }
  return delay(out.sort((a, b) => b.date.localeCompare(a.date)))
}

/** Rows for the downloadable files. All values come from the sample data. */
export function csvFor(record) {
  const c = record.campaign
  if (record.download === 'summary') {
    return [
      ['SAMPLE DATA: not a real campaign record'],
      ['Campaign', c.title], ['Organisation', c.org.name], ['Cause', c.domain], ['District', c.place.district], ['Province', c.place.province],
      ['Goal (AVAX)', c.goal], ['Raised (AVAX)', c.money.raised], ['Released (AVAX)', c.money.released], ['Locked (AVAX)', c.money.locked],
      ['Audit', c.audit?.status ?? 'none yet'],
      [],
      ['Milestone', 'Title', 'Amount (AVAX)', 'Destination', 'Destination type', 'State', 'Evidence fingerprint', 'Released at (UTC)', 'Release transaction'],
      ...c.milestones.map((m) => [m.index, m.title, m.amount, m.destination.name, m.destination.type, m.state, m.proof?.hash ?? '', m.releasedAt ?? '', m.releaseTx ?? '']),
    ]
  }
  return [
    ['SAMPLE DATA: simulated transactions, not real blockchain activity'],
    ['Time (UTC)', 'Event', 'Block', 'Transaction', 'From', 'To', 'Amount (AVAX)', 'Milestone'],
    ...LEDGER.filter((e) => e.campaignId === c.id).slice().reverse()
      .map((e) => [e.at, e.type, e.block, e.tx, e.from, e.to, e.value || '', e.args?.milestone ?? '']),
  ]
}
