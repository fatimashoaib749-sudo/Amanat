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

async function request(path, { method = 'GET', body, account } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (account) headers['X-Demo-Account'] = account

  let res
  try {
    res = await fetch(`${API_ROOT}${path}`, {
      method,
      credentials: 'omit',
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })
  } catch {
    throw new DemoApiError('Could not reach the demo API. Start it with npm run demo -w @amanat/server.')
  }

  let data
  try {
    data = await res.json()
  } catch {
    throw new DemoApiError('The demo API returned an unreadable response.', { status: res.status })
  }

  if (!res.ok) {
    const message = data?.error?.message || data?.message || `The demo API returned HTTP ${res.status}.`
    throw new DemoApiError(message, { status: res.status, code: data?.error?.code })
  }
  return data
}

export async function getCampaigns({ domain, status } = {}) {
  const query = new URLSearchParams()
  if (domain) query.set('domain', domain)
  if (status) query.set('status', status)
  const suffix = query.toString()
  const body = await request(`/campaigns${suffix ? `?${suffix}` : ''}`)
  return Array.isArray(body?.data) ? body.data : []
}

export async function getCampaign(id) {
  if (!Number.isInteger(id) || id < 1) throw new DemoApiError('Enter a valid campaign id.', { status: 400 })
  const body = await request(`/campaigns/${encodeURIComponent(id)}`)
  return body?.campaign ?? null
}

export async function getCampaignDonations(id) {
  if (!Number.isInteger(id) || id < 1) throw new DemoApiError('Enter a valid campaign id.', { status: 400 })
  const body = await request(`/campaigns/${encodeURIComponent(id)}/donations`)
  return Array.isArray(body?.data) ? body.data : []
}

export async function donate(campaignId, amountAvax, account) {
  if (!Number.isInteger(campaignId) || campaignId < 1) throw new DemoApiError('Enter a valid campaign id.', { status: 400 })
  if (!account) throw new DemoApiError('Choose a demo donor account first.', { status: 400 })
  return request(`/campaigns/${encodeURIComponent(campaignId)}/donations`, {
    method: 'POST',
    account,
    body: { amountAvax: String(amountAvax) },
  })
}

export async function getOrganisations() {
  const body = await request('/organisations')
  return Array.isArray(body?.data) ? body.data : []
}

export async function getOrganisation(addressOrAccount) {
  const value = String(addressOrAccount ?? '').trim()
  if (!value) return null
  const body = await request(`/organisations/${encodeURIComponent(value)}`)
  return body?.organisation ?? null
}

export async function getLedger({ campaignId, type, address, limit } = {}) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries({ campaignId, type, address, limit })) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
  }
  const suffix = query.toString()
  return request(`/ledger${suffix ? `?${suffix}` : ''}`)
}

export async function getTransaction(hash) {
  const value = String(hash ?? '').trim().toLowerCase()
  if (!isTxHash(value)) throw new DemoApiError('Enter a 0x transaction hash with 64 hex characters.', { status: 400 })
  const body = await request(`/transactions/${value}`)
  return Array.isArray(body?.events) ? body : null
}

export async function getRules() {
  return request('/rules')
}

export async function getDemoAccounts() {
  const body = await request('/demo/accounts')
  return { data: Array.isArray(body?.data) ? body.data : [], chain: body?.chain ?? null }
}

export async function getDonations(address) {
  const value = String(address ?? '').trim().toLowerCase()
  if (!ADDRESS.test(value)) throw new DemoApiError('Enter a valid demo wallet address.', { status: 400 })
  return request(`/donors/${value}/donations`)
}

export async function getObjections(campaignId, index) {
  const body = await request(`/campaigns/${encodeURIComponent(campaignId)}/milestones/${encodeURIComponent(index)}/objections`)
  return body?.objections ?? null
}
