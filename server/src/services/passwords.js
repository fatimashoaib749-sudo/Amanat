import { hash, verify } from '@node-rs/argon2'
import * as activity from './activity.js'
import * as sessions from './sessions.js'
import { getWithAccess } from './users.js'
import { randomToken, sha256 } from '../lib/security.js'
import { badRequest, conflict, forbidden, tooMany, unauthorized, unprocessable } from '../lib/errors.js'

/**
 * Optional email and password sign-in (D3). Passwords are hashed with Argon2id
 * (the library's default algorithm), using OWASP's recommended minimum settings.
 */
const ARGON2 = { memoryCost: 19456, timeCost: 2, parallelism: 1 }
export const PASSWORD_MIN = 12
export const PASSWORD_MAX = 128
const MAX_FAILED_ATTEMPTS = 5
const LOCK_MINUTES = 15
const VERIFY_TTL_MS = 24 * 3600 * 1000
const RESET_TTL_MS = 60 * 60 * 1000

const wrongCredentials = () => unauthorized('That email and password don’t match an account.', 'INVALID_CREDENTIALS')

let dummyHash
async function dummy() {
  // Used when the email is unknown, so a wrong email takes as long as a wrong password.
  dummyHash ??= await hash(randomToken(16), ARGON2)
  return dummyHash
}

export function checkPasswordRules(password, email) {
  if (typeof password !== 'string' || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    throw badRequest(`Passwords must be ${PASSWORD_MIN}–${PASSWORD_MAX} characters.`)
  }
  if (email && password.toLowerCase() === email.toLowerCase()) throw badRequest('Your password can’t be your email address.')
}

export const hashPassword = (password) => hash(password, ARGON2)

async function issueEmailToken(tx, { userId, email, purpose, ttlMs }) {
  const token = randomToken(32)
  await tx.emailToken.create({ data: { tokenHash: sha256(token), userId, email, purpose, expiresAt: new Date(Date.now() + ttlMs) } })
  return token
}

export async function register(db, { email, password, displayName, requestId }) {
  checkPasswordRules(password, email)
  const passwordHash = await hashPassword(password)
  return db.$transaction(async (tx) => {
    if (await tx.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } })) {
      throw conflict('An account with that email already exists.', 'EMAIL_TAKEN')
    }
    const u = await tx.user.create({ data: { email, displayName: displayName ?? null, password: { create: { passwordHash } } } })
    await activity.record(tx, { actor: { userId: u.id }, action: 'user.created', entityType: 'user', entityId: u.id, after: { method: 'password', email }, requestId })
    const verifyToken = await issueEmailToken(tx, { userId: u.id, email, purpose: 'verify', ttlMs: VERIFY_TTL_MS })
    return { user: await getWithAccess(tx, u.id), verifyToken }
  })
}

export async function login(db, { email, password }) {
  const user = await db.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, include: { password: true } })
  const cred = user?.password
  if (!cred) {
    await verify(await dummy(), String(password)).catch(() => false)
    throw wrongCredentials()
  }
  if (cred.lockedUntil && cred.lockedUntil > new Date()) {
    throw tooMany(`Too many failed attempts. Try again after ${LOCK_MINUTES} minutes.`, 'ACCOUNT_LOCKED')
  }
  const ok = await verify(cred.passwordHash, String(password)).catch(() => false)
  if (!ok) {
    const attempts = cred.failedAttempts + 1
    const lock = attempts >= MAX_FAILED_ATTEMPTS
    await db.passwordCredential.update({
      where: { userId: user.id },
      data: lock ? { failedAttempts: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60 * 1000) } : { failedAttempts: attempts },
    })
    if (lock) throw tooMany(`Too many failed attempts. Try again after ${LOCK_MINUTES} minutes.`, 'ACCOUNT_LOCKED')
    throw wrongCredentials()
  }
  if (cred.failedAttempts || cred.lockedUntil) {
    await db.passwordCredential.update({ where: { userId: user.id }, data: { failedAttempts: 0, lockedUntil: null } })
  }
  // Checked only after the password, so this doesn't reveal which emails exist.
  if (user.status !== 'active') throw forbidden('This account is suspended.', 'ACCOUNT_SUSPENDED')
  return getWithAccess(db, user.id)
}

/** Sets a first password, or changes it (the current one is required). Signs out other sessions. */
export async function setPassword(db, { actor, userId, currentPassword, newPassword, keepTokenHash, requestId }) {
  const user = await db.user.findUnique({ where: { id: userId }, include: { password: true } })
  if (!user.email) throw unprocessable('Add an email address before setting a password.', 'EMAIL_REQUIRED')
  checkPasswordRules(newPassword, user.email)
  if (user.password) {
    const ok = await verify(user.password.passwordHash, String(currentPassword ?? '')).catch(() => false)
    if (!ok) throw unauthorized('Your current password is incorrect.', 'INVALID_CREDENTIALS')
  }
  const passwordHash = await hashPassword(newPassword)
  await db.$transaction(async (tx) => {
    await tx.passwordCredential.upsert({
      where: { userId },
      create: { userId, passwordHash },
      update: { passwordHash, failedAttempts: 0, lockedUntil: null },
    })
    await sessions.revokeAllForUser(tx, userId, { exceptTokenHash: keepTokenHash })
    await activity.record(tx, { actor, action: user.password ? 'user.password_changed' : 'user.password_set', entityType: 'user', entityId: userId, requestId })
  })
}

export async function issueVerification(db, { userId, email }) {
  return issueEmailToken(db, { userId, email, purpose: 'verify', ttlMs: VERIFY_TTL_MS })
}

async function consumeToken(tx, token, purpose) {
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return null
  const row = await tx.emailToken.findUnique({ where: { tokenHash: sha256(token) } })
  if (!row || row.purpose !== purpose || row.usedAt || row.expiresAt <= new Date()) return null
  const used = await tx.emailToken.updateMany({ where: { tokenHash: row.tokenHash, usedAt: null }, data: { usedAt: new Date() } })
  return used.count === 1 ? row : null
}

export async function verifyEmail(db, { token, requestId }) {
  return db.$transaction(async (tx) => {
    const row = await consumeToken(tx, token, 'verify')
    const user = row && (await tx.user.findUnique({ where: { id: row.userId } }))
    // The link only counts for the address it was sent to.
    if (!row || !user?.email || user.email.toLowerCase() !== row.email.toLowerCase()) {
      throw badRequest('This verification link is invalid or has expired.')
    }
    await tx.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } })
    await activity.record(tx, { actor: { userId: user.id }, action: 'user.email_verified', entityType: 'user', entityId: user.id, after: { email: user.email }, requestId })
  })
}

/** Returns a reset token for an account with a password, or null. The caller always answers 202. */
export async function requestReset(db, { email }) {
  const user = await db.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, include: { password: true } })
  if (!user?.password || user.status !== 'active') return null
  return { token: await issueEmailToken(db, { userId: user.id, email: user.email, purpose: 'reset', ttlMs: RESET_TTL_MS }), email: user.email }
}

export async function resetPassword(db, { token, newPassword, requestId }) {
  const row = await db.emailToken.findUnique({ where: { tokenHash: typeof token === 'string' ? sha256(token) : '' } }).catch(() => null)
  checkPasswordRules(newPassword, row?.email)
  const passwordHash = await hashPassword(newPassword)
  await db.$transaction(async (tx) => {
    const used = await consumeToken(tx, token, 'reset')
    if (!used) throw badRequest('This reset link is invalid or has expired.')
    await tx.passwordCredential.update({ where: { userId: used.userId }, data: { passwordHash, failedAttempts: 0, lockedUntil: null } })
    await sessions.revokeAllForUser(tx, used.userId)
    await activity.record(tx, { actor: { userId: used.userId }, action: 'user.password_reset', entityType: 'user', entityId: used.userId, requestId })
  })
}
