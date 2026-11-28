import { randomToken, sha256 } from '../lib/security.js'

const TOUCH_EVERY_MS = 5 * 60 * 1000

/**
 * The CSRF token is derived from the session token. Only someone who can read the
 * session cookie can compute it, and other websites can't read the cookie.
 */
export function csrfFor(sessionToken) {
  return sha256(`csrf:${sessionToken}`)
}

export async function create(db, config, { userId, method, userAgent }) {
  const token = randomToken(32)
  const expiresAt = new Date(Date.now() + config.session.ttlHours * 3600 * 1000)
  await db.session.create({
    data: { tokenHash: sha256(token), userId, method, expiresAt, userAgent: userAgent?.slice(0, 200) ?? null },
  })
  return { token, csrfToken: csrfFor(token), expiresAt }
}

/** The active session for a cookie token, or null if it is unknown, expired, revoked or the user is suspended. */
export async function load(db, token) {
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return null
  const tokenHash = sha256(token)
  const s = await db.session.findUnique({ where: { tokenHash }, include: { user: true } })
  if (!s || s.revokedAt || s.expiresAt <= new Date() || s.user.status !== 'active') return null
  if (Date.now() - s.lastSeenAt.getTime() > TOUCH_EVERY_MS) {
    await db.session.update({ where: { tokenHash }, data: { lastSeenAt: new Date() } })
  }
  return s
}

export async function revoke(db, token) {
  await db.session.updateMany({ where: { tokenHash: sha256(token), revokedAt: null }, data: { revokedAt: new Date() } })
}

/** Signs a user out everywhere, optionally keeping the current session. */
export async function revokeAllForUser(db, userId, { exceptTokenHash } = {}) {
  await db.session.updateMany({
    where: { userId, revokedAt: null, ...(exceptTokenHash ? { NOT: { tokenHash: exceptTokenHash } } : {}) },
    data: { revokedAt: new Date() },
  })
}
