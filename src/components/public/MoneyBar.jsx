import { useCurrency } from '../../currency/currency.jsx'

/**
 * The ledger bar: how a campaign's goal divides into money already
 * released to destinations, money still locked in the contract, and the
 * part not yet raised. It never shows "spent"; that needs evidence.
 */
export default function MoneyBar({ money, legend = true, height = 'h-2.5' }) {
  const { goal, released, locked, raised } = money
  const { formatMoney } = useCurrency()
  const pct = (v) => `${Math.min(100, (v / goal) * 100)}%`
  const label = `${formatMoney(raised)} raised of ${formatMoney(goal)} goal: ${formatMoney(released)} released to destinations, ${formatMoney(locked)} locked in the contract.`

  return (
    <div className="flex flex-col gap-2">
      <div role="img" aria-label={label} className={`flex w-full overflow-hidden rounded-full bg-paper-sunken ${height}`}>
        <span className="h-full bg-thread" style={{ width: pct(released) }} />
        <span className="h-full bg-seal" style={{ width: pct(locked) }} />
      </div>
      {legend && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-hidden="true">
          <li className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-thread" /> Released {formatMoney(released)}</li>
          <li className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-seal" /> Locked {formatMoney(locked)}</li>
          <li className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full border border-line-strong bg-paper-sunken" /> To raise {formatMoney(Math.max(0, goal - raised))}</li>
        </ul>
      )}
    </div>
  )
}
