import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CurrencyProvider, useCurrency } from '../../currency/currency.jsx'
import CurrencyToggle from './CurrencyToggle.jsx'

const getRate = vi.hoisted(() => vi.fn())

vi.mock('../../services/rates.js', () => ({ getAvaxPkrRate: () => getRate() }))

function Probe() {
  const { formatMoney, rateLabel } = useCurrency()
  return <output>{formatMoney(1, 0)} · {rateLabel}</output>
}

function renderToggle() {
  return render(
    <CurrencyProvider>
      <Probe />
      <CurrencyToggle />
    </CurrencyProvider>,
  )
}

describe('CurrencyToggle', () => {
  beforeEach(() => {
    localStorage.clear()
    getRate.mockReset()
    getRate.mockResolvedValue({ rate: 1799, live: true, fetchedAt: '2026-11-28T00:00:00.000Z' })
  })

  afterEach(cleanup)

  it('defaults to AVAX and switches to PKR using the live rate', async () => {
    renderToggle()

    expect(await screen.findByText('1 AVAX · live rate')).toBeTruthy()
    const pkr = screen.getByRole('radio', { name: 'Show amounts in Pakistani rupees' })
    expect(pkr.getAttribute('aria-checked')).toBe('false')

    await userEvent.click(pkr)

    expect(await screen.findByText('Rs 1,799 · live rate')).toBeTruthy()
    expect(pkr.getAttribute('aria-checked')).toBe('true')
    expect(localStorage.getItem('amanat-currency')).toBe('pkr')
  })

  it('restores the saved preference and can switch back to AVAX', async () => {
    localStorage.setItem('amanat-currency', 'pkr')
    renderToggle()

    expect(await screen.findByText('Rs 1,799 · live rate')).toBeTruthy()
    const avax = screen.getByRole('radio', { name: 'Show amounts in AVAX' })
    expect(avax.getAttribute('aria-checked')).toBe('false')

    await userEvent.click(avax)

    expect(await screen.findByText('1 AVAX · live rate')).toBeTruthy()
    expect(avax.getAttribute('aria-checked')).toBe('true')
    expect(localStorage.getItem('amanat-currency')).toBe('avax')
  })

  it('uses the sample label when no live rate is available', async () => {
    getRate.mockResolvedValue({ rate: 8000, live: false, fetchedAt: null })
    localStorage.setItem('amanat-currency', 'pkr')
    renderToggle()

    expect(await screen.findByText('Rs 8,000 · sample rate')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Show amounts in Pakistani rupees' }).getAttribute('aria-checked')).toBe('true')
  })
})
