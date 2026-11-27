import { formatAvax, formatPkr, avaxToPkr, SAMPLE_PKR_PER_AVAX } from '../../lib/format.js'

/**
 * AVAX first (the unit the contract holds), with an approximate rupee value
 * underneath. Pass `pkr` alone for explainers that are purely in rupees.
 */
export default function Amount({ avax, pkr, size = 'md', showPkr = true, className = '' }) {
  const big = { sm: 'text-base', md: 'text-xl', lg: 'text-3xl', xl: 'text-5xl' }[size]

  if (avax == null && pkr != null) {
    return <span className={`font-display tabular-nums ${big} ${className}`}>{formatPkr(pkr)}</span>
  }

  return (
    <span className={`inline-flex flex-col ${className}`}>
      <span className={`font-display tabular-nums leading-tight ${big}`}>{formatAvax(avax)}</span>
      {showPkr && (
        <span
          className="text-xs text-ink-3 tabular-nums"
          title={`Approximate. Uses a sample rate of 1 AVAX = ${formatPkr(SAMPLE_PKR_PER_AVAX)}; no live price feed yet.`}
        >
          ≈ {formatPkr(avaxToPkr(avax))} · sample rate
        </span>
      )}
    </span>
  )
}
