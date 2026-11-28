export function amountNumber(value) {
  if (value && typeof value === 'object') return Number(value.avax ?? value.wei ?? 0) || 0
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

export function dateLabel(value) {
  if (!value) return ''
  return String(value).slice(0, 16).replace('T', ' ')
}

export function moneyState(state) {
  return ({ pending: 'allocated', proof_submitted: 'objection_open', frozen: 'frozen', released: 'released' })[state] ?? state ?? 'allocated'
}

const PLACES = {
  Dadu: { province: 'Sindh', lat: 26.85, lng: 67.6 },
  Tharparkar: { province: 'Sindh', lat: 24.74, lng: 69.8 },
  Quetta: { province: 'Balochistan', lat: 30.18, lng: 66.98 },
  Karachi: { province: 'Sindh', lat: 24.86, lng: 67.01 },
  Multan: { province: 'Punjab', lat: 30.2, lng: 71.47 },
}

function destinationType(label = '') {
  const s = label.toLowerCase()
  if (s.includes('shop') || s.includes('ration')) return 'Ration shop'
  if (s.includes('transport')) return 'Transport company'
  if (s.includes('hospital') || s.includes('clinic')) return 'Hospital'
  if (s.includes('school')) return 'School'
  return 'Supplier'
}

export function shapeOrganisation(raw) {
  if (!raw) return null
  return {
    id: raw.demoAccount ?? raw.address,
    name: raw.name ?? 'Unknown organisation',
    wallet: raw.address,
    city: raw.city ?? '',
    province: raw.province ?? '',
    about: raw.about ?? '',
    domains: [],
    verification: raw.status === 'approved' ? 'org_verified' : raw.status === 'pending' ? 'org_pending' : 'org_none',
    verifiedOn: raw.status === 'approved' ? String(raw.chain?.network ?? 'demo') : null,
    joined: null,
    source: 'demo-api',
    chain: raw.chain ?? null,
  }
}

export function shapeCampaign(raw, donations = []) {
  if (!raw) return null
  const money = raw.money ?? {}
  const milestones = (raw.milestones ?? []).map((m) => ({
    index: Number(m.index ?? 0) + 1,
    title: m.title ?? `Milestone ${Number(m.index ?? 0) + 1}`,
    description: m.description ?? null,
    amount: amountNumber(m.amount),
    destination: {
      name: m.destination?.label ?? m.destination?.address ?? 'Contract destination',
      type: destinationType(m.destination?.label),
      wallet: m.destination?.address ?? '',
    },
    state: moneyState(m.state),
    freezeCount: Number(m.freezeCount ?? 0),
    proof: m.proof
      ? {
          label: m.proof.label ?? m.proof.note ?? 'Evidence submitted',
          submittedAt: dateLabel(m.proof.submittedAt),
          hash: m.proof.hash,
          note: m.proof.note ?? null,
        }
      : null,
    objectionEnds: m.objectionWindowEndsAt ? dateLabel(m.objectionWindowEndsAt) : null,
    releasedAt: m.state === 'released' && m.proof ? dateLabel(m.proof.submittedAt) : null,
    releaseTx: null,
    frozenNote: m.freezeCount > 0 ? 'Frozen by donors; a new evidence round is needed.' : null,
  }))

  const raised = amountNumber(money.donated)
  let cover = raised
  const funding = milestones.map((m) => {
    const part = Math.max(0, Math.min(m.amount, cover))
    cover -= m.amount
    return part
  })

  const placeKey = raw.district || raw.organisation?.city || ''
  const place = PLACES[placeKey] ?? { province: raw.organisation?.province ?? '', lat: 30, lng: 70 }
  const firstDonation = donations.reduce((first, d) => (!first || d.at < first.at ? d : first), null)
  const updates = milestones
    .filter((m) => m.proof)
    .map((m) => ({ date: m.proof.submittedAt.slice(0, 10), text: `Evidence submitted for milestone ${m.index}: ${m.proof.label}` }))
    .sort((a, b) => b.date.localeCompare(a.date))

  return {
    id: raw.id,
    title: raw.title ?? `Campaign #${raw.id}`,
    domain: raw.domain ?? 'flood',
    orgId: raw.organisation?.demoAccount ?? raw.organisation?.address ?? null,
    place: { district: raw.district ?? '', province: place.province, lat: place.lat, lng: place.lng },
    status: raw.status === 'active' ? 'active' : 'completed',
    createdAt: firstDonation ? dateLabel(firstDonation.at).slice(0, 10) : new Date().toISOString().slice(0, 10),
    goal: amountNumber(money.goal),
    raised,
    donors: new Set(donations.map((d) => d.args?.donor ?? d.donor).filter(Boolean)).size,
    summary: raw.description ?? '',
    objectives: milestones.map((m) => m.description ?? m.title),
    milestones,
    updates,
    donations: [],
    money: {
      goal: amountNumber(money.goal),
      raised,
      released: amountNumber(money.released),
      refunded: amountNumber(money.refundsClaimed),
      locked: amountNumber(money.locked),
      funding,
    },
    rules: raw.rules ?? null,
    org: shapeOrganisation(raw.organisation),
    source: 'demo-api',
    chain: raw.chain ?? null,
  }
}

export function shapeDonationEvent(event, campaign = null) {
  if (!event) return null
  const amount = amountNumber(event.args?.amount)
  return {
    id: event.txHash,
    campaignId: event.campaignId,
    campaign,
    amount,
    at: dateLabel(event.at),
    tx: event.txHash,
    donor: event.args?.donor ?? null,
    from: event.args?.donor ?? null,
    block: event.blockNumber,
    source: 'demo-api',
    chain: event.chain ?? null,
  }
}

export function shapeLedgerEvent(event, campaign = null) {
  if (!event) return null
  const args = event.args ?? {}
  const amount = amountNumber(args.amount ?? args.weight ?? args.totalDonated)
  return {
    ...event,
    campaign,
    tx: event.txHash,
    from: args.donor ?? args.voter ?? args.org ?? args.caller ?? '',
    to: args.destination?.address ?? args.to ?? args.org ?? '',
    value: amount,
    block: event.blockNumber,
    ms: Date.parse(event.at),
    source: 'demo-api',
  }
}

export function campaignMap(campaigns) {
  return new Map(campaigns.map((c) => [c.id, c]))
}

export function weekOf(value) {
  const d = new Date(value)
  d.setUTCHours(0, 0, 0, 0)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}
