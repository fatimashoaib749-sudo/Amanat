/**
 * Who may do what (docs/PHASE2_DESIGN.md §3.4). Deny by default: an endpoint names a
 * permission, and only the roles listed here get it. Hiding a button in React is not
 * security; every check happens here, on the server.
 *
 * Roles: 'user' is every signed-in account (a donor). 'admin' and 'auditor' come from
 * role_grants. Organisation membership arrives in Phase 3.
 */
export const PERMISSIONS = Object.freeze({
  'account:read': ['user'],
  'account:update': ['user'],
  'users:read': ['admin'],
  'users:suspend': ['admin'],
  'roles:read': ['admin'],
  'roles:grant': ['admin'],
  'roles:revoke': ['admin'],
  'activity:read': ['admin', 'auditor'],
})

export function can(roles, permission) {
  const allowed = PERMISSIONS[permission]
  if (!allowed) throw new Error(`Unknown permission "${permission}"`)
  return allowed.some((role) => roles.includes(role))
}
