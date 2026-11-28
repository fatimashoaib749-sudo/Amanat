import { useEffect, useId, useState } from 'react'
import { Heart, Info, CheckCircle2, AlertCircle } from 'lucide-react'
import Button from '../ui/Button.jsx'
import HashChip from '../ui/HashChip.jsx'
import MoneyBar from './MoneyBar.jsx'
import { formatAvax, formatPkr, avaxToPkr } from '../../lib/format.js'
import { useCurrency } from '../../currency/currency.jsx'
import { donateToCampaign } from '../../services/index.js'
import { DemoApiError, isDemoEnabled } from '../../services/demoApi.js'
import { DEMO_ACCOUNT_EVENT, demoAccountLabel, demoAccountsForRole, getDemoAccountId, setDemoAccountId } from '../../services/demoAccount.js'

const QUICK = [0.5, 1, 2, 5]
const AMOUNT = /^\d+(\.\d+)?$/

export default function DonatePanel({ campaign, onDonated }) {
  const [amount, setAmount] = useState('1')
  const [notice, setNotice] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(null)
  const [accountId, setAccountId] = useState(() => getDemoAccountId('donor'))
  const id = useId()
  const { rate, rateLabel, formatMoney } = useCurrency()
  const live = isDemoEnabled()
  const value = Number(amount)
  const remaining = Math.max(0, Number(campaign.goal ?? 0) - Number(campaign.money?.raised ?? 0))
  const valid = AMOUNT.test(amount) && value > 0 && (!live || value <= remaining)
  const closed = campaign.status !== 'active'

  useEffect(() => {
    const sync = () => setAccountId(getDemoAccountId('donor'))
    window.addEventListener(DEMO_ACCOUNT_EVENT, sync)
    return () => window.removeEventListener(DEMO_ACCOUNT_EVENT, sync)
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    setError('')
    setSuccess(null)
    try {
      const result = await donateToCampaign(campaign.id, amount, accountId)
      setNotice(false)
      setSuccess({ amount: value, hash: result.transaction?.hash ?? null })
      setAmount('1')
      onDonated?.(result.campaign)
    } catch (cause) {
      setError(cause instanceof DemoApiError || cause instanceof Error ? cause.message : 'The donation could not be completed.')
    } finally {
      setBusy(false)
    }
  }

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
        <form className="flex flex-col gap-4" onSubmit={submit}>
          {live && (
            <label className="flex flex-col gap-1.5 text-sm text-ink-2" htmlFor={`${id}-account`}>
              Donating as
              <select
                id={`${id}-account`}
                value={accountId}
                onChange={(e) => setDemoAccountId('donor', e.target.value)}
                className="h-10 rounded-[var(--radius-seal)] border border-line-strong bg-paper px-2 text-sm text-ink"
              >
                {demoAccountsForRole('donor').map((persona) => (
                  <option key={persona} value={persona}>{demoAccountLabel(persona)}</option>
                ))}
              </select>
            </label>
          )}

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold text-ink">Amount</legend>
            <div className="grid grid-cols-4 gap-2">
              {QUICK.map((q) => (
                <button
                  key={q}
                  type="button"
                  aria-pressed={value === q}
                  disabled={live && q > remaining}
                  onClick={() => { setAmount(String(q)); setNotice(false); setError(''); setSuccess(null) }}
                  className={`h-10 rounded-[var(--radius-seal)] border text-sm font-medium tabular-nums ${value === q ? 'border-amanat bg-amanat-soft text-amanat' : 'border-line-strong text-ink-2 hover:border-ink-2'} disabled:cursor-not-allowed disabled:opacity-40`}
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
              onChange={(e) => { setAmount(e.target.value.replace(/[^0-9.]/g, '')); setNotice(false); setError(''); setSuccess(null) }}
              aria-invalid={!valid}
              aria-describedby={`${id}-pkr`}
              className="h-11 rounded-[var(--radius-seal)] border border-line-strong bg-paper px-3 font-mono text-ink tabular-nums"
            />
            <p id={`${id}-pkr`} className="text-xs text-ink-3">
              {live && value > remaining
                ? `At most ${formatAvax(remaining)} remains in this campaign`
                : valid
                  ? `≈ ${formatPkr(avaxToPkr(value, rate))} (${rateLabel})`
                  : 'Enter an amount greater than 0'}
            </p>
          </fieldset>

          <Button type="submit" size="lg" disabled={!valid || busy}>
            <Heart className="size-4" aria-hidden="true" /> {busy ? 'Sending donation…' : `Donate ${valid ? formatAvax(value) : ''}`}
          </Button>

          {error && (
            <div role="alert" className="flex gap-2.5 rounded-md border border-alert bg-alert-soft p-3 text-sm text-ink">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-alert" aria-hidden="true" />
              <p>{error}</p>
            </div>
          )}

          {success && (
            <div role="status" className="flex flex-col gap-2 rounded-md border border-thread bg-thread-soft p-3 text-sm text-ink">
              <p className="flex items-center gap-2 font-medium"><CheckCircle2 className="size-4 text-thread-text" aria-hidden="true" /> Donation recorded on the local test chain</p>
              <p className="text-ink-2">{formatAvax(success.amount)} was added to this campaign and your donor dashboard.</p>
              {success.hash && <HashChip value={success.hash} sample label="Transaction" />}
            </div>
          )}

          {!live && notice && (
            <div role="status" className="flex gap-2.5 rounded-md border border-dashed border-line-strong bg-paper-sunken p-3 text-sm text-ink-2">
              <Info className="mt-0.5 size-4 shrink-0 text-thread-text" aria-hidden="true" />
              <p>
                <strong className="text-ink">Donating isn’t live yet.</strong> The smart contract hasn’t been deployed, so no wallet was contacted and no
                money moved.
              </p>
            </div>
          )}
          <p className="text-xs text-ink-3">
            {live
              ? 'This is a local simulated chain. The transaction is real contract execution, but the AVAX has no value.'
              : 'Your donation will go to the smart contract, not to Amanat or the organisation.'}
          </p>
        </form>
      )}
    </aside>
  )
}
