import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { ROLES } from './roles.js'

const DEMO_KEY = 'amanat-demo-role'
const USER_KEY = 'amanat-account'
const SessionContext = createContext(null)

function readDemoRole() {
  try {
    const id = sessionStorage.getItem(DEMO_KEY)
    return ROLES[id] ? id : null
  } catch {
    return null
  }
}

function readUser() {
  try {
    const raw = sessionStorage.getItem(USER_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

function roleIdFor(user) {
  const roles = Array.isArray(user?.roles) ? user.roles.map((role) => String(role).toLowerCase()) : []
  if (roles.includes('admin')) return 'admin'
  if (roles.includes('organisation')) return 'organisation'
  return 'donor'
}

export function SessionProvider({ children }) {
  const [demoRoleId, setDemoRoleId] = useState(readDemoRole)
  const [user, setUser] = useState(readUser)

  const signIn = useCallback((id) => {
    try {
      sessionStorage.setItem(DEMO_KEY, id)
      sessionStorage.removeItem(USER_KEY)
    } catch { void 0 }
    setUser(null)
    setDemoRoleId(id)
  }, [])

  const signInWithUser = useCallback((nextUser) => {
    try {
      sessionStorage.setItem(USER_KEY, JSON.stringify(nextUser))
      sessionStorage.removeItem(DEMO_KEY)
    } catch { void 0 }
    setDemoRoleId(null)
    setUser(nextUser)
  }, [])

  const signOut = useCallback(() => {
    try {
      sessionStorage.removeItem(DEMO_KEY)
      sessionStorage.removeItem(USER_KEY)
    } catch { void 0 }
    setDemoRoleId(null)
    setUser(null)
  }, [])

  const roleId = user ? roleIdFor(user) : demoRoleId
  const value = useMemo(
    () => ({ role: roleId ? ROLES[roleId] : null, user, account: Boolean(user), signIn, signInWithUser, signOut, demo: !user }),
    [roleId, user, signIn, signInWithUser, signOut],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSession() {
  return useContext(SessionContext)
}
