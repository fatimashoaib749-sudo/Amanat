import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { FALLBACK_PKR_PER_AVAX, avaxToPkr, formatAvax, formatPkr } from '../lib/format.js'
import { getAvaxPkrRate } from '../services/rates.js'

const KEY = 'amanat-currency'
const CurrencyContext = createContext(null)

function readDisplay() {
  try {
    return localStorage.getItem(KEY) === 'pkr' ? 'pkr' : 'avax'
  } catch {
    return 'avax'
  }
}

/**
 * Holds the live AVAX → PKR rate and the reader's display preference.
 * Amounts are still stored and settled in AVAX; this only changes which
 * currency leads the label. The preference is remembered between visits.
 */
export function CurrencyProvider({ children }) {
  const [display, setDisplayState] = useState(readDisplay)
  const [rate, setRate] = useState(FALLBACK_PKR_PER_AVAX)
  const [status, setStatus] = useState('loading')
  const [fetchedAt, setFetchedAt] = useState(null)

  useEffect(() => {
    let cancelled = false
    getAvaxPkrRate().then((next) => {
      if (cancelled) return
      setRate(next.rate)
      setStatus(next.live ? 'live' : 'sample')
      setFetchedAt(next.fetchedAt)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const setDisplay = useCallback((next) => {
    const value = next === 'pkr' ? 'pkr' : 'avax'
    setDisplayState(value)
    try {
      localStorage.setItem(KEY, value)
    } catch {
      /* storage unavailable: the choice still applies for this visit */
    }
  }, [])

  const value = useMemo(() => {
    const showPkr = display === 'pkr'
    const rateLabel = status === 'live' ? 'live rate' : 'sample rate'
    const toPkr = (avax) => avaxToPkr(avax, rate)
    const formatMoney = (avax, digits = 2) => (showPkr ? formatPkr(toPkr(avax)) : formatAvax(avax, digits))
    const formatOther = (avax, digits = 2) => (showPkr ? formatAvax(avax, digits) : formatPkr(toPkr(avax)))
    return { display, showPkr, setDisplay, rate, status, fetchedAt, rateLabel, toPkr, formatMoney, formatOther }
  }, [display, setDisplay, rate, status, fetchedAt])

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCurrency() {
  return useContext(CurrencyContext)
}
