import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { CurrencyProvider } from '../../currency/currency.jsx'
import CurrencyToggle from '../../components/ui/CurrencyToggle.jsx'
import AdminCampaigns from './AdminCampaigns.jsx'

vi.mock('../../services/rates.js', () => ({
  getAvaxPkrRate: () => Promise.resolve({ rate: 1799, live: true, fetchedAt: null }),
}))

vi.mock('../../services/portal.js', () => ({ getAllCampaigns: () => Promise.resolve([]) }))

vi.mock('../../lib/useAsync.js', () => ({
  default: () => ({
    data: [{
      id: 'c1',
      title: 'Flood relief',
      org: { name: 'Amanat Org' },
      status: 'active',
      money: { raised: 1, locked: 2 },
      milestones: [],
    }],
    loading: false,
    error: null,
    retry: () => {},
  }),
}))

function renderDashboard() {
  return render(
    <CurrencyProvider>
      <MemoryRouter>
        <CurrencyToggle />
        <AdminCampaigns />
      </MemoryRouter>
    </CurrencyProvider>,
  )
}

describe('AdminCampaigns currency display', () => {
  beforeEach(() => localStorage.clear())

  afterEach(cleanup)

  it('follows the global currency toggle', async () => {
    renderDashboard()

    expect(await screen.findByText('1.00 AVAX')).toBeTruthy()

    await userEvent.click(screen.getByRole('radio', { name: 'Show amounts in Pakistani rupees' }))

    expect(await screen.findByText('Rs 1,799')).toBeTruthy()
    expect(screen.queryByText('1.00 AVAX')).toBeNull()
  })
})
