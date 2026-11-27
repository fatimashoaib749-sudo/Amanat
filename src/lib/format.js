/*
 * Currency display. AVAX is the unit the contract will use; PKR is shown
 * only as an approximation so ordinary donors can relate to amounts.
 * There is no price feed yet, so the rate is an explicitly labelled sample.
 */
export const SAMPLE_PKR_PER_AVAX = 8000

export function formatAvax(value, digits = 2) {
  return `${Number(value).toLocaleString('en-PK', { minimumFractionDigits: digits, maximumFractionDigits: digits })} AVAX`
}

export function formatPkr(value) {
  return `Rs ${Math.round(Number(value)).toLocaleString('en-PK')}`
}

export function avaxToPkr(avax, rate = SAMPLE_PKR_PER_AVAX) {
  return Number(avax) * rate
}

export function shortHash(h, head = 6, tail = 4) {
  if (!h || h.length <= head + tail + 2) return h
  return `${h.slice(0, head)}…${h.slice(-tail)}`
}

export const SNOWTRACE_FUJI = 'https://testnet.snowtrace.io'
