import * as activity from './activity.js'
import * as sessions from './sessions.js'
import { conflict, notFound, unprocessable } from '../lib/errors.js'

const withAccess = { wallets: { orderBy: { linkedAt: 'asc' } }, password: { select: { userId: true } }, roleGrants: { where: { revokedAt: null } } }

/** Every signed-in account is a 'user' (a donor); admin and auditor come from active grants. */
export function rolesOf(user) {
  return ['user', ...(user.roleGrants ?? []).filter((g) => !g.revokedAt).map((g) => g.role)]
}

/** The account as the API shows it. Never includes password hashes or tokens. */
export function publicUser(user) {
  return {
    id: user.id,
    displayName: user.displayName,
    email: user.email,
    emailVerified: Boolean(user.emailVerifiedAt),
    status: user.status,
    hasPassword: Boolean(user.password),
    wallets: (user.wallets ?? []).map((w) => ({ address: w.address, isPrimary: w.isPrimary, linkedAt: w.linkedAt.toISOString() })),
    roles: rolesOf(user),
    createdAt: user.createdAt.toISOString(),
  }
}

export async function getWithAccess(db, userId) {
  return db.user.findUnique({ where: { id: userId }, include: withAccess })
}

/** Finds the account that owns `address`, creating one (with this as its primary wallet) on first sign-in. */
export async function findOrCreateByWallet(db, address, { requestId } = {}) {
  const existing = await db.userWallet.findUnique({ where: { address }, include: { user: { include: withAccess } } })
  if (existing) return { user: existing.user, created: false }
  const user = await db.$transaction(async (tx) => {
    const u = await tx.user.create({ data: { wallets: { create: { address, isPrimary: true } } } })
    await activity.record(tx, {
      actor: { userId: u.id, wallet: address },
      action: 'user.created',
      entityType: 'user',
      entityId: u.id,
      after: { method: 'siwe', wallet: address },
      requestId,
    })
    return tx.user.findUnique({ where: { id: u.id }, include: withAccess })
  })
  return { user, created: true }
}

export async function updateProfile(db, { actor, userId, displayName, email, requestId }) {
  return db.$transaction(async (tx) => {
    const before = await tx.user.findUnique({ where: { id: userId } })
    const data = {}
    if (displayName !== undefined) data.displayName = displayName
    let emailChanged = false
    if (email !== undefined && email?.toLowerCase() !== before.email?.toLowerCase()) {
      if (email === null && (await tx.passwordCredential.findUnique({ where: { userId } }))) {
        throw unprocessable('Remove your password before removing your email; you sign in with both.', 'EMAIL_REQUIRED')
      }
      if (email && (await tx.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' }, NOT: { id: userId } } }))) {
        throw conflict('That email is already used by another account.', 'EMAIL_TAKEN')
      }
      data.email = email
      data.emailVerifiedAt = null
      emailChanged = Boolean(email)
    }
    if (Object.keys(data).length === 0) return { user: await tx.user.findUnique({ where: { id: userId }, include: withAccess }), emailChanged: false }
    await tx.user.update({ where: { id: userId }, data })
    await activity.record(tx, {
      actor,
      action: 'user.profile_updated',
      entityType: 'user',
      entityId: userId,
      before: { displayName: before.displayName, email: before.email },
      after: { displayName: data.displayName ?? before.displayName, email: 'email' in data ? data.email : before.email },
      requestId,
    })
    return { user: await tx.user.findUnique({ where: { id: userId }, include: withAccess }), emailChanged }
  })
}

export async function linkWallet(db, { actor, userId, address, requestId }) {
  return db.$transaction(async (tx) => {
    const owner = await tx.userWallet.findUnique({ where: { address } })
    if (owner && owner.userId !== userId) throw conflict('This wallet is already linked to another account.', 'WALLET_TAKEN')
    if (!owner) {
      const hasPrimary = await tx.userWallet.count({ where: { userId, isPrimary: true } })
      await tx.userWallet.create({ data: { userId, address, isPrimary: hasPrimary === 0 } })
      await activity.record(tx, { actor, action: 'user.wallet_linked', entityType: 'user', entityId: userId, after: { wallet: address }, requestId })
    }
    return tx.user.findUnique({ where: { id: userId }, include: withAccess })
  })
}

export async function unlinkWallet(db, { actor, userId, address, requestId }) {
  return db.$transaction(async (tx) => {
    const wallet = await tx.userWallet.findUnique({ where: { address } })
    if (!wallet || wallet.userId !== userId) throw notFound('That wallet is not linked to your account.')
    const others = await tx.userWallet.findMany({ where: { userId, NOT: { address } }, orderBy: { linkedAt: 'asc' } })
    const hasPassword = Boolean(await tx.passwordCredential.findUnique({ where: { userId } }))
    if (others.length === 0 && !hasPassword) {
      throw unprocessable('This is your only way to sign in. Add another wallet or a password first.', 'LAST_SIGN_IN_METHOD')
    }
    await tx.userWallet.delete({ where: { address } })
    if (wallet.isPrimary && others.length) await tx.userWallet.update({ where: { address: others[0].address }, data: { isPrimary: true } })
    await activity.record(tx, { actor, action: 'user.wallet_unlinked', entityType: 'user', entityId: userId, before: { wallet: address }, requestId })
    return tx.user.findUnique({ where: { id: userId }, include: withAccess })
  })
}

/** Admin action: suspend or reactivate an account. Suspending signs it out everywhere. */
export async function setStatus(db, { actor, userId, status, reason, requestId }) {
  if (actor.userId === userId) throw unprocessable('You can’t change the status of your own account.', 'SELF_STATUS_CHANGE')
  return db.$transaction(async (tx) => {
    const before = await tx.user.findUnique({ where: { id: userId } })
    if (!before) throw notFound('No account with that id.')
    if (before.status === status) return tx.user.findUnique({ where: { id: userId }, include: withAccess })
    await tx.user.update({ where: { id: userId }, data: { status } })
    if (status === 'suspended') await sessions.revokeAllForUser(tx, userId)
    await activity.record(tx, {
      actor,
      action: status === 'suspended' ? 'user.suspended' : 'user.reactivated',
      entityType: 'user',
      entityId: userId,
      before: { status: before.status },
      after: { status, reason },
      requestId,
    })
    return tx.user.findUnique({ where: { id: userId }, include: withAccess })
  })
}

export async function search(db, { q, limit = 25 }) {
  const term = q?.trim()
  const users = await db.user.findMany({
    where: term
      ? {
          OR: [
            { email: { contains: term, mode: 'insensitive' } },
            { displayName: { contains: term, mode: 'insensitive' } },
            { wallets: { some: { address: { contains: term.toLowerCase() } } } },
          ],
        }
      : {},
    include: withAccess,
    orderBy: { createdAt: 'desc' },
    take: Math.min(limit, 100),
  })
  return users.map(publicUser)
}
