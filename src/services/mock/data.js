/*
 * SAMPLE DATA. Every organisation, campaign, wallet, hash and amount here is
 * fictional and exists only so the interface can be designed and tested
 * before the smart contract is deployed. Nothing here is real blockchain
 * activity. Each record carries `source: 'sample'` so the UI can label it.
 *
 * The shapes mirror the planned contract (PROJECT_CONTEXT.md §5.5):
 * campaigns hold milestones; each milestone has an amount and a destination
 * wallet; proof is a hash; release pays the destination directly.
 */

// Deterministic fake hex so sample hashes are stable between reloads.
function fakeHex(seed, length) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  let out = ''
  while (out.length < length) {
    h ^= h << 13
    h ^= h >>> 17
    h ^= h << 5
    out += (h >>> 0).toString(16).padStart(8, '0')
  }
  return out.slice(0, length)
}
export const fakeTx = (seed) => '0x' + fakeHex('tx:' + seed, 64)
export const fakeAddr = (seed) => '0x' + fakeHex('addr:' + seed, 40)

export const SAMPLE_CONTRACT = { address: fakeAddr('amanat-contract'), network: 'Avalanche Fuji (not deployed)' }

export const ORGANISATIONS = [
  {
    id: 'dadu-riverbank',
    name: 'Dadu Riverbank Relief Collective',
    city: 'Dadu', province: 'Sindh',
    domains: ['flood'],
    verification: 'org_verified', verifiedOn: '2026-10-02',
    joined: '2026-09-18',
    about: 'A volunteer network of teachers and shopkeepers that organises ration and shelter support in flood-affected union councils of Dadu district.',
  },
  {
    id: 'multan-food-bank',
    name: 'Multan Community Food Bank',
    city: 'Multan', province: 'Punjab',
    domains: ['food'],
    verification: 'org_verified', verifiedOn: '2026-10-11',
    joined: '2026-09-30',
    about: 'A small neighbourhood food bank that buys ration packs from local shops and distributes them through family codes.',
  },
  {
    id: 'lyari-clinic',
    name: 'Lyari Free Clinic Collective',
    city: 'Karachi', province: 'Sindh',
    domains: ['medical'],
    verification: 'org_verified', verifiedOn: '2026-10-20',
    joined: '2026-10-05',
    about: 'Doctors and volunteers who arrange treatment at partner hospitals; bills are paid directly to the hospital.',
  },
  {
    id: 'thar-lantern',
    name: 'Thar Lantern Schools',
    city: 'Mithi', province: 'Sindh',
    domains: ['education'],
    verification: 'org_verified', verifiedOn: '2026-09-28',
    joined: '2026-09-12',
    about: 'Runs three village schools in Tharparkar and pays fees, books and teacher stipends term by term.',
  },
  {
    id: 'swat-zakat',
    name: 'Swat Valley Zakat Committee',
    city: 'Mingora', province: 'Khyber Pakhtunkhwa',
    domains: ['zakat', 'flood'],
    verification: 'org_verified', verifiedOn: '2026-10-15',
    joined: '2026-10-01',
    about: 'A mosque-based committee that distributes zakat to households it has assessed as eligible, through partner ration shops.',
  },
  {
    id: 'quetta-water',
    name: 'Quetta Clean Water Trust',
    city: 'Quetta', province: 'Balochistan',
    domains: ['flood'],
    verification: 'org_pending',
    joined: '2026-11-20',
    about: 'Has applied to Amanat. Its registration documents have not been checked yet, so it cannot create campaigns.',
  },
].map((o) => ({ ...o, wallet: fakeAddr(o.id), source: 'sample' }))

const dest = (name, type) => ({ name, type, wallet: fakeAddr(name) })

/*
 * Milestone state is one of: allocated | proof_submitted | objection_open |
 * released | frozen. Amounts are in AVAX.
 */
export const CAMPAIGNS = [
  {
    id: 'dadu-flood-rations',
    title: 'Ration packs for flood-affected families in Dadu',
    domain: 'flood', orgId: 'dadu-riverbank',
    place: { district: 'Dadu', province: 'Sindh', lat: 26.73, lng: 67.78 },
    status: 'active', createdAt: '2026-10-08',
    goal: 60, raised: 41.5, donors: 128,
    summary: 'Monthly ration packs for families in relief camps, bought from a local shop and handed over against family codes.',
    objectives: [
      'Buy 500 monthly ration packs (flour, rice, lentils, oil, sugar) from a local store.',
      'Transport the packs to two relief camps.',
      'Hand each pack to a registered family against a one-time code.',
    ],
    milestones: [
      { title: 'Purchase ration packs', amount: 24, destination: dest('Al-Noor Ration Store', 'Ration shop'), state: 'released',
        proof: { label: 'Purchase invoice #A-1182', submittedAt: '2026-11-12 16:20' }, releasedAt: '2026-11-14 18:05' },
      { title: 'Transport to relief camps', amount: 12, destination: dest('Indus Goods Transport', 'Transport company'), state: 'objection_open',
        proof: { label: 'Transport contract and loading photos', submittedAt: '2026-11-27 11:40' }, objectionEnds: '2026-11-29 11:40' },
      { title: 'Family hand-over by code', amount: 24, destination: dest('Al-Noor Ration Store (codes)', 'Ration shop'), state: 'allocated' },
    ],
    updates: [
      { date: '2026-11-27', text: 'Transport contract signed; loading photos uploaded as evidence for Milestone 2.' },
      { date: '2026-11-14', text: 'Milestone 1 released: the contract paid Al-Noor Ration Store directly.' },
    ],
    audit: null,
  },
  {
    id: 'multan-ramadan-packs',
    title: 'Ramadan ration packs for 300 households in Multan',
    domain: 'food', orgId: 'multan-food-bank',
    place: { district: 'Multan', province: 'Punjab', lat: 30.2, lng: 71.47 },
    status: 'active', createdAt: '2026-11-03',
    goal: 30, raised: 12.2, donors: 57,
    summary: 'Ration packs ordered ahead of Ramadan and released only as families collect them with their codes.',
    objectives: ['Order 300 ration packs from two neighbourhood shops.', 'Pay shops per pack collected, using family codes.'],
    milestones: [
      { title: 'First 180 packs', amount: 18, destination: dest('Chowk Bazaar General Store', 'Ration shop'), state: 'allocated' },
      { title: 'Remaining 120 packs', amount: 12, destination: dest('Hussain Agahi Karyana', 'Ration shop'), state: 'allocated' },
    ],
    updates: [{ date: '2026-11-03', text: 'Campaign created. Shops have agreed prices per pack.' }],
    audit: null,
  },
  {
    id: 'lyari-dialysis',
    title: 'Six months of dialysis for 12 patients',
    domain: 'medical', orgId: 'lyari-clinic',
    place: { district: 'Karachi South', province: 'Sindh', lat: 24.86, lng: 67.0 },
    status: 'active', createdAt: '2026-09-25',
    goal: 45, raised: 45, donors: 203,
    summary: 'Dialysis sessions billed by a partner hospital and paid directly to it, two months at a time.',
    objectives: ['Fund 2 months of sessions at a time.', 'Pay the hospital only after it confirms the bill.'],
    milestones: [
      { title: 'Months 1–2', amount: 15, destination: dest('Saddar General Hospital', 'Hospital'), state: 'released',
        proof: { label: 'Hospital bill, Sep–Oct', submittedAt: '2026-10-28 10:00' }, releasedAt: '2026-10-30 10:05' },
      { title: 'Months 3–4', amount: 15, destination: dest('Saddar General Hospital', 'Hospital'), state: 'frozen',
        proof: { label: 'Hospital bill, Nov–Dec', submittedAt: '2026-11-20 09:30' }, frozenAt: '2026-11-22 09:30',
        frozenNote: 'Donors holding 34% of donated funds voted to freeze (example threshold: 30%). Funds stay locked.' },
      { title: 'Months 5–6', amount: 15, destination: dest('Saddar General Hospital', 'Hospital'), state: 'allocated' },
    ],
    updates: [
      { date: '2026-11-22', text: 'Milestone 2 frozen by donor vote. The organisation says it will upload a corrected bill.' },
      { date: '2026-10-30', text: 'Milestone 1 released directly to the hospital.' },
    ],
    audit: null,
  },
  {
    id: 'thar-school-year',
    title: 'One school year for 40 children in Tharparkar',
    domain: 'education', orgId: 'thar-lantern',
    place: { district: 'Tharparkar', province: 'Sindh', lat: 24.74, lng: 69.8 },
    status: 'active', createdAt: '2026-09-15',
    goal: 36, raised: 28.4, donors: 91,
    summary: 'Fees, books and teacher stipends paid term by term, directly to the school’s account.',
    objectives: ['Pay each term at its start.', 'Stop payments for a student who leaves; unspent funds stay locked.'],
    milestones: [
      { title: 'Term 1', amount: 12, destination: dest('Lantern School No. 2', 'School'), state: 'released',
        proof: { label: 'Enrolment list (codes only) and fee invoice', submittedAt: '2026-09-30 12:00' }, releasedAt: '2026-10-02 12:10' },
      { title: 'Term 2', amount: 12, destination: dest('Lantern School No. 2', 'School'), state: 'allocated' },
      { title: 'Term 3', amount: 12, destination: dest('Lantern School No. 2', 'School'), state: 'allocated' },
    ],
    updates: [{ date: '2026-10-02', text: 'Term 1 fees released to the school.' }],
    audit: null,
  },
  {
    id: 'swat-zakat-winter',
    title: 'Zakat for eligible households in Swat this winter',
    domain: 'zakat', orgId: 'swat-zakat',
    place: { district: 'Swat', province: 'Khyber Pakhtunkhwa', lat: 35.22, lng: 72.43 },
    status: 'active', createdAt: '2026-11-10',
    goal: 25, raised: 6.8, donors: 22,
    summary: 'Zakat kept separate from general donations and redeemed at a ration shop only by assessed households.',
    objectives: ['Assess eligibility before codes are issued.', 'Keep zakat funds separate from other giving.'],
    milestones: [
      { title: 'December distribution', amount: 15, destination: dest('Mingora Bazaar Store', 'Ration shop'), state: 'allocated' },
      { title: 'January distribution', amount: 10, destination: dest('Mingora Bazaar Store', 'Ration shop'), state: 'allocated' },
    ],
    updates: [{ date: '2026-11-10', text: 'Campaign created. Eligibility assessment under way.' }],
    audit: null,
  },
  {
    id: 'swat-winter-shelter',
    title: 'Winter shelter kits after the Swat floods',
    domain: 'flood', orgId: 'swat-zakat',
    place: { district: 'Swat', province: 'Khyber Pakhtunkhwa', lat: 35.3, lng: 72.36 },
    status: 'completed', createdAt: '2026-09-20',
    goal: 20, raised: 20, donors: 74,
    summary: 'Tents, blankets and stoves for families whose homes were damaged.',
    objectives: ['Buy 150 shelter kits.', 'Distribute through the committee’s volunteers.'],
    milestones: [
      { title: 'Purchase kits', amount: 12, destination: dest('Frontier Tent House', 'Supplier'), state: 'released',
        proof: { label: 'Supplier invoice', submittedAt: '2026-10-04 15:00' }, releasedAt: '2026-10-06 15:10' },
      { title: 'Stoves and fuel', amount: 8, destination: dest('Swat Gas & Stove', 'Supplier'), state: 'released',
        proof: { label: 'Supplier invoice and delivery photos', submittedAt: '2026-10-18 13:00' }, releasedAt: '2026-10-20 13:05' },
    ],
    updates: [{ date: '2026-10-20', text: 'All milestones released. Campaign completed; audit not started yet.' }],
    audit: { status: 'audit_pending' },
  },
  {
    id: 'thar-textbooks',
    title: 'Textbooks for three village schools',
    domain: 'education', orgId: 'thar-lantern',
    place: { district: 'Tharparkar', province: 'Sindh', lat: 24.9, lng: 70.1 },
    status: 'completed', createdAt: '2026-09-12',
    goal: 10, raised: 10, donors: 36,
    summary: 'A full set of Sindhi and Urdu textbooks for every class.',
    objectives: ['Buy textbook sets from the provincial board’s distributor.'],
    milestones: [
      { title: 'Textbook sets', amount: 10, destination: dest('Hyderabad Book Distributors', 'Supplier'), state: 'released',
        proof: { label: 'Distributor invoice and delivery note', submittedAt: '2026-09-22 11:00' }, releasedAt: '2026-09-24 11:05' },
    ],
    updates: [{ date: '2026-11-18', text: 'Independent audit completed with no findings.' }],
    audit: { status: 'audit_passed', by: 'Sample Audit Partners (fictional)', completedOn: '2026-11-18', report: 'Reconciliation of 1 milestone against invoice and delivery note.' },
  },
].map((c) => ({
  ...c,
  source: 'sample',
  milestones: c.milestones.map((m, i) => ({
    ...m,
    index: i + 1,
    proof: m.proof && { ...m.proof, hash: fakeTx(`${c.id}:proof:${i}`) },
    releaseTx: m.releasedAt ? fakeTx(`${c.id}:release:${i}`) : undefined,
  })),
}))

/** A few sample donations per campaign, newest first. Not a complete list. */
export function sampleDonations(campaign, count = 5) {
  const amounts = [0.5, 2, 0.25, 1, 5, 0.75, 3]
  return Array.from({ length: count }, (_, i) => ({
    donor: fakeAddr(`${campaign.id}:donor:${i}`),
    amount: amounts[(i + campaign.id.length) % amounts.length],
    tx: fakeTx(`${campaign.id}:donation:${i}`),
    at: `2026-11-${String(27 - i * 3).padStart(2, '0')} ${String(9 + i).padStart(2, '0')}:1${i}`,
    source: 'sample',
  }))
}
