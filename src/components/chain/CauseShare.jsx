import { DOMAINS } from '../../data/domains.js'
import { useCurrency } from '../../currency/currency.jsx'

const ORDER = ['flood', 'food', 'medical', 'education', 'zakat'] // fixed categorical order

/** Share of all money raised, by cause: one stacked bar, 2px gaps, legend with values. */
export default function CauseShare({ campaigns }) {
  const { formatMoney } = useCurrency()
  const total = campaigns.reduce((a, c) => a + c.money.raised, 0)
  const rows = ORDER.map((d) => ({ d, v: campaigns.filter((c) => c.domain === d).reduce((a, c) => a + c.money.raised, 0) })).filter((r) => r.v > 0)

  return (
    <div className="flex flex-col gap-4">
      <div role="img" aria-label={rows.map((r) => `${DOMAINS[r.d].short} ${Math.round((r.v / total) * 100)}%`).join(', ')} className="flex h-9 gap-[2px] overflow-hidden rounded-md">
        {rows.map((r) => (
          <div key={r.d} title={`${DOMAINS[r.d].label}: ${formatMoney(r.v)}`} className="h-full first:rounded-l-md last:rounded-r-md"
            style={{ width: `${(r.v / total) * 100}%`, background: `var(--viz-${r.d})` }} />
        ))}
      </div>
      <ul className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-5">
        {rows.map((r) => {
          const D = DOMAINS[r.d]
          return (
            <li key={r.d} className="flex items-start gap-2">
              <span className="mt-1 size-3 shrink-0 rounded-sm" style={{ background: `var(--viz-${r.d})` }} aria-hidden="true" />
              <span><span className="text-ink">{D.label}</span><br /><span className="text-ink-3 tabular-nums">{formatMoney(r.v)} · {Math.round((r.v / total) * 100)}%</span></span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
