const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8787'
const API_ROOT = `${API_BASE.replace(/\/+$/, '')}/api/v1`
const HASH = /^0x[0-9a-fA-F]{64}$/
const ADDRESS = /^0x[0-9a-fA-F]{40}$/

export class DemoApiError extends Error {
  constructor(message, { status, code } = {}) {
    super(message)
    this.name = 'DemoApiError'
    this.status = status
    this.code = code
  }
}

export const isDemoEnabled = () => import.meta.env.VITE_DATA_SOURCE === 'demo'
export const isTxHash = (value) => HASH.test(String(value ?? '').trim())

async function get(path) {
  let res
  try {
    res = await fetch(`${API_ROOT}${path}`, {
      credentials: 'omit',
      headers: { Accept: 'application/json' },
    })
  } catch {
    throw new DemoApiError('Could not reach the demo API. Start it with npm run demo -w @amanat/server.')
  }

  let body
  try {
    body = await res.json()
  } catch {
    throw new DemoApiError('The demo API returned an unreadable response.', { status: res.status })
  }

  if (!res.ok) {
    const message = body?.error?.message || body?.message || `The demo API returned HTTP ${res.status}.`
    throw new DemoApiError(message, { status: res.status, code: body?.error?.code })
  }
  return body
}

export async function getTransaction(hash) {
  const value = String(hash ?? '').trim().toLowerCase()
  if (!isTxHash(value)) throw new DemoApiError('Enter a 0x transaction hash with 64 hex characters.', { status: 400 })
  const body = await get(`/transactions/${value}`)
  return Array.isArray(body?.events) ? body : null
}

export async function getCampaign(id) {
  if (!Number.isInteger(id) || id < 1) throw new DemoApiError('Enter a valid campaign id.', { status: 400 })
  const body = await get(`/campaigns/${encodeURIComponent(id)}`)
  return body?.campaign ?? null
}

export async function getLedger({ campaignId, type, address, limit } = {}) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries({ campaignId, type, address, limit })) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
  }
  const suffix = query.toString()
  return get(`/ledger${suffix ? `?${suffix}` : ''}`)
}

export async function getDemoAccounts() {
  const body = await get('/demo/accounts')
  return { data: Array.isArray(body?.data) ? body.data : [], chain: body?.chain ?? null }
}

export async function getDonations(address) {
  const value = String(address ?? '').trim().toLowerCase()
  if (!ADDRESS.test(value)) throw new DemoApiError('Enter a valid demo wallet address.', { status: 400 })
  return get(`/donors/${value}/donations`)
}
