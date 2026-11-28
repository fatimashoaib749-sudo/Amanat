/*
 * The one place pages get data from. Sample data is the default; with
 * VITE_DATA_SOURCE=demo the same return shapes come from the local demo API.
 */
import { ORGANISATIONS, CAMPAIGNS, SAMPLE_CONTRACT } from './mock/data.js'
import { getLatestDonations } from './ledger.js'
import { summariseCampaign } from './money.js'
import { isDemoEnabled } from './demoApi.js'
import * as live from './live/index.js'

export const DATA_SOURCE = 'sample'

const delay = (v) => new Promise((r) => setTimeout(() => r(v), 150))

const withOrg = (c) => ({ ...c, org: ORGANISATIONS.find((o) => o.id === c.orgId), money: summariseCampaign(c) })

export function getCampaigns(filters = {}) {
  if (isDemoEnabled()) return live.getCampaigns(filters)
  const { domain, status } = filters
  return delay(
    CAMPAIGNS.filter((c) => (!domain || c.domain === domain) && (!status || c.status === status)).map(withOrg),
  )
}

export function getCampaign(id) {
  if (isDemoEnabled()) return live.getCampaign(id)
  const c = CAMPAIGNS.find((x) => x.id === id)
  if (!c) return delay(null)
  return delay({ ...withOrg(c), donations: getLatestDonations(c.id) })
}

export function getFeaturedCampaigns() {
  if (isDemoEnabled()) return live.getFeaturedCampaigns()
  return delay(CAMPAIGNS.filter((c) => c.status === 'active').slice(0, 3).map(withOrg))
}

export function getOrganisations() {
  if (isDemoEnabled()) return live.getOrganisations()
  return delay(
    ORGANISATIONS.map((o) => ({ ...o, campaignCount: CAMPAIGNS.filter((c) => c.orgId === o.id).length })),
  )
}

export function getOrganisation(id) {
  if (isDemoEnabled()) return live.getOrganisation(id)
  const o = ORGANISATIONS.find((x) => x.id === id)
  if (!o) return delay(null)
  return delay({ ...o, campaigns: CAMPAIGNS.filter((c) => c.orgId === o.id).map(withOrg) })
}

/** Platform totals computed from the current records, never typed in by hand. */
export function getPlatformStats() {
  if (isDemoEnabled()) return live.getStats()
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

export function donateToCampaign(id, amount, accountId) {
  if (!isDemoEnabled()) return Promise.reject(new Error('Donating is only available with VITE_DATA_SOURCE=demo.'))
  return live.donateToCampaign(id, amount, accountId)
}
