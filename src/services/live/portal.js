import * as api from '../demoApi.js'
import { getDemoAccountId } from '../demoAccount.js'
import { amountNumber, dateLabel, shapeCampaign, shapeDonationEvent, shapeOrganisation } from '../demoAdapter.js'
import { donationJourney } from '../journey.js'
import { getCampaigns } from './index.js'

function resolveOrgId(orgId) {
  if (orgId === 'dadu-riverbank') return 'org'
  if (orgId === 'quetta-water') return 'org2'
  return orgId
}

async function donorView(roleId = 'donor') {
  const accountId = getDemoAccountId(roleId)
  const accounts = await api.getDemoAccounts()
  const persona = accounts.data.find((p) => p.id === accountId)
  const response = persona ? await api.getDonations(persona.address) : { donations: [], byCampaign: [] }
  const summaries = new Map((response.byCampaign ?? []).map((s) => [s.campaignId, s]))
  const campaigns = new Map()

  for (const campaignId of summaries.keys()) {
    const raw = await api.getCampaign(campaignId)
    campaigns.set(campaignId, shapeCampaign(raw))
  }

  const donations = (response.donations ?? []).map((event) => {
    const summary = summaries.get(event.campaignId)
    const campaign = campaigns.get(event.campaignId)
    const donation = shapeDonationEvent(event, campaign)
    const gave = amountNumber(summary?.youGave)
    const weight = gave ? donation.amount / gave : 0
    return {
      ...donation,
      share: weight,
      releasedShare: weight * amountNumber(summary?.yourShareReleased),
      lockedShare: weight * amountNumber(summary?.yourShareLocked),
      claimableRefund: weight * amountNumber(summary?.claimableRefund),
      campaignStatus: summary?.campaignStatus ?? campaign?.status,
    }
  })

  return { accountId, persona, donations }
}

export async function getDonorDonations() {
  const { donations } = await donorView()
  return donations.sort((a, b) => b.at.localeCompare(a.at))
}

export async function getDonorDonation(id) {
  const { donations } = await donorView()
  const donation = donations.find((d) => d.id === id)
  return donation ? { ...donation, journey: donationJourney(donation) } : null
}

export async function getDonorObjections() {
  const { donations } = await donorView()
  const byCampaign = new Map()
  for (const donation of donations) {
    byCampaign.set(donation.campaignId, (byCampaign.get(donation.campaignId) ?? 0) + donation.amount)
  }

  const out = []
  for (const [campaignId, myAmount] of byCampaign) {
    const campaign = donations.find((d) => d.campaignId === campaignId)?.campaign
    for (const milestone of campaign?.milestones ?? []) {
      if (!['objection_open', 'frozen'].includes(milestone.state)) continue
      const tally = await api.getObjections(campaignId, milestone.index - 1).catch(() => null)
      out.push({
        campaign,
        milestone,
        myAmount,
        weight: campaign?.money?.raised ? myAmount / campaign.money.raised : 0,
        tally: tally ? amountNumber(tally.freezeVotes) : 0,
        open: milestone.state === 'objection_open',
      })
    }
  }
  return out
}

export async function getDonorRefunds() {
  const { donations } = await donorView()
  return donations
    .filter((d) => d.claimableRefund > 0 || d.campaignStatus === 'refundable')
    .map((d) => ({ ...d, frozen: (d.campaign?.milestones ?? []).filter((m) => m.state === 'frozen') }))
}

export async function getOrgDashboard(orgId) {
  const id = resolveOrgId(orgId)
  const [rawCampaigns, org] = await Promise.all([api.getCampaigns(), api.getOrganisation(id).catch(() => null)])
  const campaigns = rawCampaigns
    .filter((c) => c.organisation?.demoAccount === id || c.organisation?.address === id)
    .map((c) => shapeCampaign(c))
  return { org: shapeOrganisation(org), campaigns }
}

export async function getOrgCampaign(orgId, id) {
  const persona = resolveOrgId(orgId)
  const raw = await api.getCampaign(Number(id))
  if (!raw) return null
  if (raw.organisation?.demoAccount !== persona && raw.organisation?.address !== persona) return null
  const donations = await api.getCampaignDonations(raw.id)
  return shapeCampaign(raw, donations)
}

export async function getApplications() {
  const rows = await api.getOrganisations()
  return rows.filter((o) => o.status === 'pending').map((o) => ({ ...shapeOrganisation(o), docs: [] }))
}

export async function getAllCampaigns() {
  return getCampaigns()
}

export async function getFrozenCases() {
  const campaigns = await getCampaigns()
  const out = []
  for (const campaign of campaigns) {
    for (const milestone of campaign.milestones.filter((m) => m.state === 'frozen')) {
      const tally = await api.getObjections(campaign.id, milestone.index - 1).catch(() => null)
      out.push({ campaign, milestone, tally: tally ? amountNumber(tally.freezeVotes) : 0 })
    }
  }
  return out
}

export async function getRoleAssignments() {
  const { data } = await api.getDemoAccounts()
  const labels = { admin: 'Administrator', organisation: 'Organisation', donor: 'Donor', destination: 'Milestone destination' }
  return data.map((p) => ({ wallet: p.address, role: labels[p.role] ?? p.role, holder: p.label }))
}

export async function getActivity() {
  const [campaigns, ledger] = await Promise.all([getCampaigns(), api.getLedger({ limit: 500 })])
  const titles = new Map(campaigns.map((c) => [c.id, c.title]))
  const kinds = {
    OrgRegistered: 'Organisation registered',
    Donated: 'Donation received',
    ProofSubmitted: 'Evidence submitted',
    VoteCast: 'Freeze vote cast',
    MilestoneReleased: 'Milestone released',
  }
  const sources = { Donated: 'chain', ProofSubmitted: 'evidence', MilestoneReleased: 'chain', VoteCast: 'problem' }
  return (ledger.data ?? [])
    .map((event) => ({
      at: dateLabel(event.at),
      kind: kinds[event.type] ?? event.type,
      who: titles.get(event.campaignId) ?? event.args?.org ?? event.args?.donor ?? 'Amanat contract',
      source: sources[event.type] ?? 'neutral',
      tx: event.txHash,
    }))
    .sort((a, b) => b.at.localeCompare(a.at))
}
