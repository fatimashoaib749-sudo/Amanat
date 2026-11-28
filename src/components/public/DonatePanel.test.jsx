import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CurrencyProvider } from '../../currency/currency.jsx'
import DonatePanel from './DonatePanel.jsx'

vi.mock('../../services/rates.js', () => ({
  getAvaxPkrRate: () => Promise.resolve({ rate: 1799, live: true, fetchedAt: null }),
}))

vi.mock('../../services/demoApi.js', () => ({
  isDemoEnabled: () => true,
  DemoApiError: class DemoApiError extends Error {},
}))

vi.mock('../../services/index.js', () => ({ donateToCampaign: vi.fn() }))

import { donateToCampaign } from '../../services/index.js'

const campaign = {
  id: 1,
  title: 'Flood relief, Dadu (demo)',
  status: 'active',
  goal: 10,
  donors: 2,
  money: { goal: 10, raised: 5.5, released: 0, locked: 5.5, refunded: 0, funding: [5.5, 0] },
}

function renderPanel(onDonated = () => {}) {
  return render(
    <CurrencyProvider>
      <DonatePanel campaign={campaign} onDonated={onDonated} />
    </CurrencyProvider>,
  )
}

describe('DonatePanel demo donations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.sessionStorage.clear()
  })

  afterEach(cleanup)

  it('submits the selected demo donor amount and shows the recorded transaction', async () => {
    donateToCampaign.mockResolvedValue({
      campaign: { ...campaign, money: { ...campaign.money, raised: 6.5 } },
      transaction: { hash: `0x${'a'.repeat(64)}` },
    })
    const onDonated = vi.fn()
    renderPanel(onDonated)

    await userEvent.click(screen.getByRole('button', { name: /Donate 1\.00 AVAX/i }))

    expect(await screen.findByText(/Donation recorded on the local test chain/i)).toBeTruthy()
    expect(donateToCampaign).toHaveBeenCalledWith(1, '1', 'donor1')
    expect(onDonated).toHaveBeenCalledTimes(1)
  })

  it('shows the API refusal instead of a success message', async () => {
    donateToCampaign.mockRejectedValue(new Error('This donation would go past the campaign goal.'))
    renderPanel()

    await userEvent.click(screen.getByRole('button', { name: /Donate 1\.00 AVAX/i }))

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('go past the campaign goal')
    expect(screen.queryByText(/Donation recorded/i)).toBeNull()
  })

  it('disables quick amounts that exceed the remaining goal', () => {
    renderPanel()
    expect(screen.getByRole('button', { name: '5' }).disabled).toBe(true)
  })
})
