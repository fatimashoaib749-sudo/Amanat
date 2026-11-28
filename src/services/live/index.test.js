import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../demoApi.js'
import { donateToCampaign } from './index.js'

vi.mock('../demoApi.js', () => ({
  donate: vi.fn(),
  getCampaign: vi.fn(),
  getCampaignDonations: vi.fn(),
  getCampaigns: vi.fn(),
  getOrganisations: vi.fn(),
  getLedger: vi.fn(),
  getRules: vi.fn(),
  DemoApiError: class DemoApiError extends Error {},
}))

vi.mock('../demoAccount.js', () => ({ getDemoAccountId: () => 'donor2' }))

const campaignRaw = {
  id: 1,
  title: 'Flood relief, Dadu (demo)',
  description: 'Ration bags',
  domain: 'flood',
  district: 'Dadu',
  status: 'active',
  organisation: { address: '0xorg', name: 'Dadu Riverbank Trust', demoAccount: 'org', status: 'approved' },
  money: {
    goal: { avax: '10' },
    donated: { avax: '8' },
    locked: { avax: '8' },
    released: { avax: '0' },
    refundsClaimed: { avax: '0' },
  },
  rules: { objectionWindowSeconds: 120 },
  milestones: [{ index: 0, title: 'Ration bags', amount: { avax: '8' }, destination: { address: '0xshop', label: 'Ration shop' }, state: 'pending' }],
  chain: { network: 'local-simulated' },
}

const donationEvent = {
  txHash: `0x${'b'.repeat(64)}`,
  campaignId: 1,
  type: 'Donated',
  at: '2026-11-28T12:00:00.000Z',
  blockNumber: 7,
  args: { donor: '0xdonor', amount: { avax: '2.5' } },
}

describe('demo donation adapter', () => {
  beforeEach(() => vi.clearAllMocks())

  it('sends AVAX as a string with the selected demo account and reshapes the updated campaign', async () => {
    api.donate.mockResolvedValue({ campaign: campaignRaw, transaction: { hash: donationEvent.txHash } })
    api.getCampaign.mockResolvedValue(campaignRaw)
    api.getCampaignDonations.mockResolvedValue([donationEvent])

    const result = await donateToCampaign('1', '2.5')

    expect(api.donate).toHaveBeenCalledWith(1, '2.5', 'donor2')
    expect(result.campaign.money.raised).toBe(8)
    expect(result.campaign.donations).toHaveLength(1)
    expect(result.campaign.donations[0].amount).toBe(2.5)
    expect(result.transaction.hash).toBe(donationEvent.txHash)
  })

  it('refuses zero amounts before calling the API', async () => {
    await expect(donateToCampaign(1, '0')).rejects.toThrow(/greater than 0/)
    expect(api.donate).not.toHaveBeenCalled()
  })
})
