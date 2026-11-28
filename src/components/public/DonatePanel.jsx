import { useId, useState } from 'react'
import { Heart, Info } from 'lucide-react'
import Button from '../ui/Button.jsx'
import MoneyBar from './MoneyBar.jsx'
import { formatAvax, formatPkr, avaxToPkr } from '../../lib/format.js'
import { useCurrency } from '../../currency/currency.jsx'

const QUICK = [0.5, 1, 2, 5]

/**
 * Donation form. The contract isn't deployed, so submitting explains that
 * instead of pretending a transaction happened.
 */
export default function DonatePanel({ campaign }) {
  const [amount, setAmount] = useState('1')
  const [notice, setNotice] = useState(false)
  const id = useId()
  const { rate, rateLabel, formatMoney } = useCurrency()
  const value = Number(amount)
  const valid = Number.isFinite(value) && value > 0
  const closed = campaign.status !== 'active'

  return (
    <aside aria-labelledby={`${id}-h`} className="flex flex-col gap-5 rounded-lg border border-line bg-paper-raised p-6 shadow-1">
      <div>
        <h2 id={`${id}-h`} className="sr-only">Donate</h2>
        <p className="font-display text-3xl text-ink tabular-nums">{formatMoney(campaign.money.raised)}</p>
        <p className="text-sm text-ink-3">raised of {formatMoney(campaign.goal)} · {campaign.donors} donors</p>
      </div>
      <MoneyBar money={campaign.money} />

      {closed ? (
        <p className="rounded-md bg-paper-sunken p-3 text-sm text-ink-2">This campaign is completed and no longer accepts donations.</p>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (valid) setNotice(true)
          }}
        >
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold text-ink">Amount</legend>
            <div className="grid grid-cols-4 gap-2">
              {QUICK.map((q) => (
                <button
                  key={q}
                  type="button"
                  aria-pressed={value === q}
                  onClick={() => { setAmount(String(q)); setNotice(false) }}
                  className={`h-10 rounded-[var(--radius-seal)] border text-sm font-medium tabular-nums ${value === q ? 'border-amanat bg-amanat-soft text-amanat' : 'border-line-strong text-ink-2 hover:border-ink-2'}`}
                >
                  {q}
                </button>
              ))}
            </div>
            <label htmlFor={`${id}-amt`} className="mt-2 text-sm text-ink-2">Or enter an amount in AVAX</label>
            <input
              id={`${id}-amt`}
              inputMode="decimal"
              value={amount}
              onChange={(e) => { setAmount(e.target.value.replace(/[^0-9.]/g, '')); setNotice(false) }}
              aria-invalid={!valid}
              aria-describedby={`${id}-pkr`}
              className="h-11 rounded-[var(--radius-seal)] border border-line-strong bg-paper px-3 font-mono text-ink tabular-nums"
            />
            <p id={`${id}-pkr`} className="text-xs text-ink-3">
              {valid ? `≈ ${formatPkr(avaxToPkr(value, rate))} (${rateLabel})` : 'Enter an amount greater than 0'}
            </p>
          </fieldset>
          <Button type="submit" size="lg" disabled={!valid}><Heart className="size-4" aria-hidden="true" /> Donate {valid ? formatAvax(value) : ''}</Button>
          {notice && (
            <div role="status" className="flex gap-2.5 rounded-md border border-dashed border-line-strong bg-paper-sunken p-3 text-sm text-ink-2">
              <Info className="mt-0.5 size-4 shrink-0 text-thread-text" aria-hidden="true" />
              <p>
                <strong className="text-ink">Donating isn’t live yet.</strong> The smart contract hasn’t been deployed, so no wallet was contacted and no
                money moved.
              </p>
            </div>
          )}
          <p className="text-xs text-ink-3">Your donation will go to the smart contract, not to Amanat or the organisation.</p>
        </form>
      )}
    </aside>
  )
}
