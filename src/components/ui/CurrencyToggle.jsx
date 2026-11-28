import { Coins, IndianRupee } from 'lucide-react'
import { useCurrency } from '../../currency/currency.jsx'

const OPTIONS = [
  { value: 'avax', label: 'AVAX', title: 'Show amounts in AVAX', Icon: Coins },
  { value: 'pkr', label: 'PKR', title: 'Show amounts in Pakistani rupees', Icon: IndianRupee },
]

/** Choose which currency leads every amount. The contract still holds AVAX. */
export default function CurrencyToggle({ compact = false }) {
  const { display, setDisplay } = useCurrency()

  return (
    <div role="radiogroup" aria-label="Display currency" className="inline-flex rounded-[var(--radius-seal)] border border-line bg-paper-sunken p-0.5">
      {OPTIONS.map(({ value, label, title, Icon }) => {
        const on = display === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={title}
            title={title}
            onClick={() => setDisplay(value)}
            className={`inline-flex items-center gap-1.5 rounded-[calc(var(--radius-seal)-2px)] px-2.5 py-1 text-xs font-medium transition-colors ${
              on ? 'bg-paper-raised text-ink shadow-1' : 'text-ink-3 hover:text-ink'
            }`}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            <span className={compact ? 'sr-only' : 'max-sm:sr-only'}>{label}</span>
          </button>
        )
      })}
    </div>
  )
}
