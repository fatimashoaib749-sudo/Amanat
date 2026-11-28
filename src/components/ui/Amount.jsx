import { avaxToPkr, formatAvax, formatPkr } from '../../lib/format.js'
import { useCurrency } from '../../currency/currency.jsx'

/**
 * An amount the contract holds, in AVAX, with its approximate rupee value.
 * The reader's currency choice decides which one leads; the other stays
 * underneath so the on-chain value is never lost. Pass `pkr` alone for
 * explainers that are purely in rupees.
 */
export default function Amount({ avax, pkr, size = 'md', showPkr = true, className = '' }) {
  const { showPkr: preferPkr, rate, rateLabel } = useCurrency()
  const big = { sm: 'text-base', md: 'text-xl', lg: 'text-3xl', xl: 'text-5xl' }[size]

  if (avax == null && pkr != null) {
    return <span className={`font-display tabular-nums ${big} ${className}`}>{formatPkr(pkr)}</span>
  }

  const avaxText = formatAvax(avax)
  const pkrText = formatPkr(avaxToPkr(avax, rate))
  const title = `Approximate. 1 AVAX = ${formatPkr(rate)} (${rateLabel}); ${
    rateLabel === 'live rate' ? 'updated from a public price feed' : 'no live price feed yet'
  }.`

  return (
    <span className={`inline-flex flex-col ${className}`}>
      <span className={`font-display tabular-nums leading-tight ${big}`}>{preferPkr ? pkrText : avaxText}</span>
      {showPkr && (
        <span className="text-xs text-ink-3 tabular-nums" title={title}>
          {preferPkr ? avaxText : `≈ ${pkrText}`} · {rateLabel}
        </span>
      )}
    </span>
  )
}
