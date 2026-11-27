/*
 * SAMPLE portal data: the demo donor's donations, organisation applications
 * and the audit queue. Fictional, like everything in ./data.js.
 */
import { fakeTx } from './data.js'

export const DONOR_DONATIONS = [
  { id: 'dn-1001', campaignId: 'dadu-flood-rations', amount: 1, at: '2026-10-20 19:12' },
  { id: 'dn-1002', campaignId: 'dadu-flood-rations', amount: 0.5, at: '2026-11-26 21:40' },
  { id: 'dn-1003', campaignId: 'lyari-dialysis', amount: 2, at: '2026-10-02 13:05' },
  { id: 'dn-1004', campaignId: 'thar-school-year', amount: 0.75, at: '2026-09-20 10:30' },
  { id: 'dn-1005', campaignId: 'swat-winter-shelter', amount: 1, at: '2026-09-25 18:00' },
].map((d) => ({ ...d, tx: fakeTx('donor:' + d.id), source: 'sample' }))

/** Sample tallies of freeze votes, as a share of the campaign's donated amount. */
export const FREEZE_TALLY = {
  'dadu-flood-rations:2': 0.12,
  'lyari-dialysis:2': 0.34,
}

/** Documents an organisation submits for verification. Stored privately off chain, never on chain. */
export const APPLICATION_DOCS = {
  'quetta-water': [
    { name: 'Registration certificate', state: 'submitted' },
    { name: 'Trustees’ identity documents', state: 'submitted', note: 'Private. Visible to verifiers only.' },
    { name: 'Wallet ownership declaration', state: 'submitted' },
    { name: 'Office address proof', state: 'missing' },
  ],
}

/** Audit assignments for completed campaigns. */
export const AUDITS = {
  'swat-winter-shelter': { assignedTo: 'demo-auditor', assignedOn: '2026-11-21' },
  'thar-textbooks': { assignedTo: 'Sample Audit Partners (fictional)', assignedOn: '2026-11-02', findings: [] },
}
