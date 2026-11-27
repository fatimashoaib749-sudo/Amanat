/*
 * The one place pages get data from. Today it reads the SAMPLE adapter;
 * when the contract is deployed, a `chain` adapter (ethers.js reading
 * contract events) replaces these functions with the same return shapes.
 */
import { ORGANISATIONS, CAMPAIGNS, SAMPLE_CONTRACT } from './mock/data.js'
import { getLatestDonations } from './ledger.js'
import { summariseCampaign } from './money.js'

export const DATA_SOURCE = 'sample'

const delay = (v) => new Promise((r) => setTimeout(() => r(v), 150))

const withOrg = (c) => ({ ...c, org: ORGANISATIONS.find((o) => o.id === c.orgId), money: summariseCampaign(c) })

export function getCampaigns({ domain, status } = {}) {
  return delay(
    CAMPAIGNS.filter((c) => (!domain || c.domain === domain) && (!status || c.status === status)).map(withOrg),
  )
}

export function getCampaign(id) {
  const c = CAMPAIGNS.find((x) => x.id === id)
  if (!c) return delay(null)
  return delay({ ...withOrg(c), donations: getLatestDonations(c.id) })
}

export function getOrganisations() {
  return delay(
    ORGANISATIONS.map((o) => ({ ...o, campaignCount: CAMPAIGNS.filter((c) => c.orgId === o.id).length })),
  )
}

export function getOrganisation(id) {
  const o = ORGANISATIONS.find((x) => x.id === id)
  if (!o) return delay(null)
  return delay({ ...o, campaigns: CAMPAIGNS.filter((c) => c.orgId === o.id).map(withOrg) })
}

/** Platform totals computed from the sample campaigns, never typed in by hand. */
export function getPlatformStats() {
  const all = CAMPAIGNS.map(summariseCampaign)
  const sum = (k) => all.reduce((a, m) => a + m[k], 0)
  return delay({
    raised: sum('raised'),
    locked: sum('locked'),
    released: sum('released'),
    campaigns: CAMPAIGNS.length,
    verifiedOrgs: ORGANISATIONS.filter((o) => o.verification === 'org_verified').length,
    donors: CAMPAIGNS.reduce((a, c) => a + c.donors, 0),
    contract: SAMPLE_CONTRACT,
  })
}
