import * as sessions from '../services/sessions.js'
import { rolesOf } from '../services/users.js'
import { can } from './policy.js'
import { forbidden, unauthorized } from '../lib/errors.js'
import { safeEqual, sha256 } from '../lib/security.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Runs on every request:
 * 1. Loads the signed-in user from the session cookie (if any).
 * 2. For requests that change data:
 *    - an Origin header from a site we don't serve is refused (stops other sites posting forms);
 *    - when signed in by cookie, the X-CSRF-Token header must match the session.
 */
export function installAuth(app) {
  const { config, prisma } = app

  app.decorateRequest('auth', null)

  app.addHook('onRequest', async (request) => {
    const token = request.cookies?.[config.session.cookieName]
    if (!token) return
    const session = await sessions.load(prisma, token)
    if (!session) return
    const user = await prisma.user.findUnique({ where: { id: session.userId }, include: { roleGrants: { where: { revokedAt: null } } } })
    request.auth = { token, tokenHash: sha256(token), userId: user.id, user, roles: rolesOf(user), method: session.method }
  })

  app.addHook('preHandler', async (request) => {
    if (SAFE_METHODS.has(request.method)) return
    const origin = request.headers.origin
    if (origin && !config.corsOrigins.includes(origin)) throw forbidden('Requests from this website are not allowed.', 'ORIGIN_NOT_ALLOWED')
    if (request.auth) {
      const sent = request.headers['x-csrf-token']
      if (!sent || !safeEqual(sent, sessions.csrfFor(request.auth.token))) {
        throw forbidden('Your session’s security token is missing or out of date. Reload the page and try again.', 'CSRF_INVALID')
      }
    }
  })
}

/** The signed-in user, or 401. */
export function requireUser(request) {
  if (!request.auth) throw unauthorized()
  return request.auth
}

/** The signed-in user if they hold `permission`; otherwise 401 (not signed in) or 403. */
export function requirePermission(request, permission) {
  const auth = requireUser(request)
  if (!can(auth.roles, permission)) throw forbidden()
  return auth
}

/** Who is acting, for the activity log. */
export function actorOf(request) {
  const auth = request.auth
  if (!auth) return null
  return { userId: auth.userId }
}
