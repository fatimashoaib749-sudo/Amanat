import * as api from '../demoApi.js'
import { getDemoAccountId } from '../demoAccount.js'
import { amountNumber, shapeCampaign, shapeDonationEvent, shapeOrganisation } from '../demoAdapter.js'

const parseId = (id) => {
  const value = Number(id)
  return Number.isInteger(value) && value > 0 ? value : null
}

async function campaignWithDonations(id) {
  const raw = await api.getCampaign(id)
  if (!raw) return null
  const donations = await api.getCampaignDonations(id)
  const campaign = shapeCampaign(raw, donations)
  campaign.donations = donations.map((event) => shapeDonationEvent(event, campaign))
  return campaign
}

export async function getCampaign(id) {
  const parsed = parseId(id)
  if (!parsed) throw new api.DemoApiError('Enter a valid campaign id.', { status: 400 })
  return campaignWithDonations(parsed)
}

export async function getCampaigns(filters = {}) {
  const rows = await api.getCampaigns(filters)
  return rows.map((row) => shapeCampaign(row))
}

export async function getFeaturedCampaigns() {
  const campaigns = await getCampaigns()
  return campaigns.filter((c) => c.status === 'active').slice(0, 3)
}

export async function getOrganisations() {
  const [rows, campaigns] = await Promise.all([api.getOrganisations(), getCampaigns()])
  return rows
    .map(shapeOrganisation)
    .filter(Boolean)
    .map((o) => ({ ...o, campaignCount: campaigns.filter((c) => c.orgId === o.id).length }))
}

export async function getOrganisation(id) {
  try {
    const [raw, campaigns] = await Promise.all([api.getOrganisation(id), getCampaigns()])
    const org = shapeOrganisation(raw)
    return org ? { ...org, campaigns: campaigns.filter((c) => c.orgId === org.id) } : null
  } catch (error) {
    if (error?.status === 404) return undefined
    throw error
  }
}

export async function getStats() {
  const [campaigns, organisations, ledger, rules] = await Promise.all([
    getCampaigns(),
    getOrganisations(),
    api.getLedger({ limit: 500 }),
    api.getRules(),
  ])
  const donated = (ledger.data ?? []).filter((e) => e.type === 'Donated')
  const sum = (key) => campaigns.reduce((total, c) => total + c.money[key], 0)
  return {
    raised: sum('raised'),
    locked: sum('locked'),
    released: sum('released'),
    campaigns: campaigns.length,
    verifiedOrgs: organisations.filter((o) => o.verification === 'org_verified').length,
    donors: new Set(donated.map((e) => e.args?.donor).filter(Boolean)).size,
    contract: { address: rules.contract ?? '', network: rules.chain?.network ?? 'local-simulated' },
  }
}

export async function donateToCampaign(id, amount, accountId) {
  const parsed = parseId(id)
  if (!parsed) throw new api.DemoApiError('Enter a valid campaign id.', { status: 400 })
  const value = String(amount ?? '').trim()
  if (!/^\d+(\.\d+)?$/.test(value) || Number(value) <= 0) throw new api.DemoApiError('Enter an amount greater than 0.', { status: 400 })

  const account = accountId || getDemoAccountId('donor')
  const result = await api.donate(parsed, value, account)
  const campaign = await campaignWithDonations(parsed)
  return { campaign, transaction: result.transaction ?? null, campaignRaw: result.campaign ?? null, donated: amountNumber(value) }
}
