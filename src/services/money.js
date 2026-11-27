/*
 * Money arithmetic for a campaign. Funds are pooled in the contract, so a
 * milestone is "funded" when cumulative donations cover it in order.
 * Released = paid to a destination. Spending and audits are NOT derived here;
 * they come from evidence and human review.
 */
export function summariseCampaign(c) {
  const released = c.milestones.filter((m) => m.state === 'released').reduce((a, m) => a + m.amount, 0)
  const refunded = c.refunded ?? 0
  const locked = Math.max(0, c.raised - released - refunded)

  let cover = c.raised
  const funding = c.milestones.map((m) => {
    const f = Math.max(0, Math.min(m.amount, cover))
    cover -= m.amount
    return f
  })

  return { goal: c.goal, raised: c.raised, released, refunded, locked, funding }
}
