import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { ROLES } from './roles.js'

/*
 * DEMO session. There is no wallet connection or backend yet, so a visitor
 * picks a role to explore. When the contract exists, roles will come from
 * the connected wallet (and on-chain role checks), not from this picker.
 */
const KEY = 'amanat-demo-role'
const SessionContext = createContext(null)

function readRole() {
  try {
    const r = sessionStorage.getItem(KEY)
    return ROLES[r] ? r : null
  } catch {
    return null
  }
}

export function SessionProvider({ children }) {
  const [roleId, setRoleId] = useState(readRole)

  const signIn = useCallback((id) => {
    try { sessionStorage.setItem(KEY, id) } catch { /* session-only demo */ }
    setRoleId(id)
  }, [])

  const signOut = useCallback(() => {
    try { sessionStorage.removeItem(KEY) } catch { /* ignore */ }
    setRoleId(null)
  }, [])

  const value = useMemo(() => ({ role: roleId ? ROLES[roleId] : null, signIn, signOut, demo: true }), [roleId, signIn, signOut])
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSession() {
  return useContext(SessionContext)
}
