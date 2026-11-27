/*
 * A donation's journey, step by step. Donations are pooled, so a donation
 * follows its campaign's milestones; the donor's share is proportional.
 * d = { amount, at, tx, campaign } where campaign includes milestones and audit.
 */
export function donationJourney(d) {
  const c = d.campaign
  const steps = [
    { status: 'donated', title: `${d.amount} AVAX given`, at: d.at, hash: d.tx, sample: true, done: true,
      detail: 'Received and locked by the smart contract in the same transaction.' },
    { status: 'allocated', title: `Pooled for ${c.milestones.length} milestone${c.milestones.length > 1 ? 's' : ''}`, done: true,
      detail: 'This gift joins other donations. Each milestone is paid only when its turn comes.' },
  ]
  for (const m of c.milestones) {
    if (m.state === 'released') {
      steps.push({ status: 'released', title: `Milestone ${m.index} released to ${m.destination.name}`, at: m.releasedAt, hash: m.releaseTx, sample: true, done: true,
        detail: `${m.title}. Paid directly by the contract after evidence was submitted.` })
    } else if (m.state === 'objection_open') {
      steps.push({ status: 'proof_submitted', title: `Milestone ${m.index}: evidence submitted`, at: m.proof.submittedAt, hash: m.proof.tx, sample: true, done: true, detail: m.proof.label })
      steps.push({ status: 'objection_open', title: `Objection window open until ${m.objectionEnds}`, done: true, detail: 'Donors to this campaign can vote to freeze this milestone.' })
    } else if (m.state === 'frozen') {
      steps.push({ status: 'frozen', title: `Milestone ${m.index} frozen by donors`, at: m.frozenAt, done: true, detail: m.frozenNote })
    } else {
      steps.push({ status: 'allocated', title: `Milestone ${m.index}: ${m.title}`, done: false, detail: `Waiting for evidence. Will be paid to ${m.destination.name}.` })
    }
  }
  if (c.audit) {
    steps.push({ status: c.audit.status, title: 'Independent audit', done: c.audit.status !== 'audit_pending',
      detail: c.audit.status === 'audit_pending' ? 'The campaign is complete; the audit has not started.' : c.audit.report })
  } else {
    steps.push({ status: 'audit_pending', title: 'Independent audit', done: false, detail: 'Happens after the campaign is completed.' })
  }
  return steps
}
