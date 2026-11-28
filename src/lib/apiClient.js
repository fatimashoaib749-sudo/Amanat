const BASE = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '')
const ROOT = `${BASE}/api/v1`
let csrfToken = null

export const isAuthEnabled = () => import.meta.env.VITE_AUTH_ENABLED === 'true'

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request(path, { method = 'GET', body, sendCsrf = false } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (sendCsrf && csrfToken) headers['X-CSRF-Token'] = csrfToken

  let res
  try {
    res = await fetch(`${ROOT}${path}`, {
      method,
      credentials: 'include',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('The Amanat API is not reachable. Check that the server is running.', 0)
  }

  const text = await res.text()
  let payload = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      throw new ApiError('The API returned an unreadable response.', res.status)
    }
  }

  if (payload?.csrfToken) csrfToken = payload.csrfToken
  if (!res.ok) {
    throw new ApiError(payload?.error?.message || payload?.message || `The request failed (${res.status}).`, res.status)
  }
  return payload
}

export const authApi = {
  session: () => request('/auth/session'),
  login: ({ email, password }) => request('/auth/login', { method: 'POST', body: { email, password }, sendCsrf: true }),
  register: ({ email, password, displayName }) =>
    request('/auth/register', { method: 'POST', body: { email, password, displayName }, sendCsrf: true }),
  logout: () => request('/auth/logout', { method: 'POST', sendCsrf: true }),
}
