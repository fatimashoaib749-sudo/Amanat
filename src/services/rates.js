/*
 * The AVAX → PKR exchange rate shown beside amounts. The contract holds AVAX;
 * rupees are only a convenience for readers. The rate comes from a public
 * price feed (CoinGecko) and falls back to a fixed sample rate when the feed
 * is unreachable, so the interface always renders. Nothing here touches funds.
 */
import { FALLBACK_PKR_PER_AVAX } from '../lib/format.js'

const ENDPOINT = 'https://api.coingecko.com/api/v3/simple/price?ids=avalanche-2&vs_currencies=pkr'
const CACHE_MS = 10 * 60 * 1000

let cached = null
let inflight = null

/**
 * @param {{ force?: boolean }} [options]
 * @returns {Promise<{ rate: number, live: boolean, fetchedAt: string | null }>}
 */
export function getAvaxPkrRate({ force = false } = {}) {
  if (!force && cached && Date.now() - cached.at < CACHE_MS) return Promise.resolve(cached.value)
  if (inflight) return inflight

  inflight = (async () => {
    try {
      const res = await fetch(ENDPOINT, { headers: { Accept: 'application/json' } })
      if (!res.ok) throw new Error(`Price feed returned ${res.status}`)
      const json = await res.json()
      const rate = Number(json?.['avalanche-2']?.pkr)
      if (!Number.isFinite(rate) || rate <= 0) throw new Error('Price feed did not include a PKR rate')
      const value = { rate, live: true, fetchedAt: new Date().toISOString() }
      cached = { at: Date.now(), value }
      return value
    } catch {
      return { rate: FALLBACK_PKR_PER_AVAX, live: false, fetchedAt: null }
    } finally {
      inflight = null
    }
  })()

  return inflight
}
