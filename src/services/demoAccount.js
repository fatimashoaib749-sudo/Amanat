const STORAGE_KEY = 'amanat-demo-account'
export const DEMO_ACCOUNT_EVENT = 'amanat:demo-account'

const ACCOUNTS = {
  donor1: 'Ayesha (donor)',
  donor2: 'Bilal (donor)',
  donor3: 'Sana (donor)',
  admin: 'Amanat admin',
  org: 'Dadu Riverbank Trust',
  org2: 'Quetta Women Welfare',
}

const ROLE_ACCOUNTS = {
  donor: ['donor1', 'donor2', 'donor3'],
  organisation: ['org', 'org2'],
  admin: ['admin'],
}

const DEFAULTS = { donor: 'donor1', organisation: 'org', admin: 'admin' }

export function demoAccountsForRole(roleId) {
  return ROLE_ACCOUNTS[roleId] ?? []
}

export function demoAccountLabel(id) {
  return ACCOUNTS[id] ?? id ?? 'Demo account'
}

export function getDemoAccountId(roleId = 'donor') {
  const allowed = demoAccountsForRole(roleId)
  if (!allowed.length) return DEFAULTS[roleId] ?? null
  try {
    const stored = window.sessionStorage.getItem(STORAGE_KEY)
    if (stored && allowed.includes(stored)) return stored
  } catch {
    void 0
  }
  return DEFAULTS[roleId] ?? allowed[0]
}

export function setDemoAccountId(roleId, id) {
  if (!demoAccountsForRole(roleId).includes(id)) return
  try {
    window.sessionStorage.setItem(STORAGE_KEY, id)
  } catch {
    void 0
  }
  window.dispatchEvent(new CustomEvent(DEMO_ACCOUNT_EVENT, { detail: { roleId, id } }))
}

export function clearDemoAccountId() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    void 0
  }
  window.dispatchEvent(new CustomEvent(DEMO_ACCOUNT_EVENT, { detail: { id: null } }))
}
