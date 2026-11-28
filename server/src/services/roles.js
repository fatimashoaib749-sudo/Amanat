import * as activity from './activity.js'
import { conflict, notFound, unprocessable } from '../lib/errors.js'

/**
 * Admin and auditor roles (G8, D5). Grants are never deleted: revoking records who
 * and when, so the history of who held power is always visible.
 */
const publicGrant = (g) => ({
  id: g.id,
  userId: g.userId,
  role: g.role,
  reason: g.reason,
  grantedBy: g.grantedBy,
  grantedAt: g.grantedAt.toISOString(),
  revokedBy: g.revokedBy,
  revokedAt: g.revokedAt?.toISOString() ?? null,
  user: g.user ? { id: g.user.id, displayName: g.user.displayName, email: g.user.email, wallets: g.user.wallets?.map((w) => w.address) ?? [] } : undefined,
})

async function findTarget(tx, { userId, wallet, email }) {
  if (userId) return tx.user.findUnique({ where: { id: userId } })
  if (wallet) return (await tx.userWallet.findUnique({ where: { address: wallet }, include: { user: true } }))?.user ?? null
  if (email) return tx.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } })
  return null
}

export async function list(db, { includeRevoked = false } = {}) {
  const grants = await db.roleGrant.findMany({
    where: includeRevoked ? {} : { revokedAt: null },
    include: { user: { include: { wallets: true } } },
    orderBy: { grantedAt: 'desc' },
  })
  return grants.map(publicGrant)
}

export async function grant(db, { actor, target, role, reason, requestId }) {
  return db.$transaction(async (tx) => {
    const user = await findTarget(tx, target)
    if (!user) throw notFound('No account matches that user, wallet or email. They need to sign in to Amanat once first.')
    if (user.status !== 'active') throw unprocessable('Suspended accounts can’t be given a role.', 'USER_SUSPENDED')
    if (await tx.roleGrant.findFirst({ where: { userId: user.id, role, revokedAt: null } })) {
      throw conflict(`This account already has the ${role} role.`, 'ROLE_ALREADY_GRANTED')
    }
    const g = await tx.roleGrant.create({ data: { userId: user.id, role, reason, grantedBy: actor?.userId ?? null } })
    await activity.record(tx, { actor, action: 'role.granted', entityType: 'role_grant', entityId: g.id, after: { userId: user.id, role, reason }, requestId })
    return publicGrant(await tx.roleGrant.findUnique({ where: { id: g.id }, include: { user: { include: { wallets: true } } } }))
  })
}

export async function revoke(db, { actor, grantId, reason, requestId }) {
  return db.$transaction(async (tx) => {
    // Lock every active admin grant first, so two admins revoking each other at the same
    // moment can't leave the platform with no admin at all.
    await tx.$queryRaw`SELECT id FROM role_grants WHERE role = 'admin' AND revoked_at IS NULL FOR UPDATE`
    const g = await tx.roleGrant.findUnique({ where: { id: grantId } })
    if (!g) throw notFound('No role grant with that id.')
    if (g.revokedAt) throw conflict('This role was already revoked.', 'ROLE_ALREADY_REVOKED')
    if (g.role === 'admin' && (await tx.roleGrant.count({ where: { role: 'admin', revokedAt: null } })) <= 1) {
      throw unprocessable('This is the last admin. Grant the role to someone else first.', 'LAST_ADMIN')
    }
    await tx.roleGrant.update({ where: { id: grantId }, data: { revokedAt: new Date(), revokedBy: actor.userId } })
    await activity.record(tx, {
      actor,
      action: 'role.revoked',
      entityType: 'role_grant',
      entityId: grantId,
      before: { userId: g.userId, role: g.role },
      after: { reason },
      requestId,
    })
    return publicGrant(await tx.roleGrant.findUnique({ where: { id: grantId }, include: { user: { include: { wallets: true } } } }))
  })
}

/**
 * The very first admin, set up from the command line (scripts/bootstrap-admin.js).
 * Refuses if an admin already exists, so it can't be used to sneak in a second one.
 */
export async function bootstrapAdmin(db, { wallet, email, reason }) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM role_grants WHERE role = 'admin' AND revoked_at IS NULL FOR UPDATE`
    if (await tx.roleGrant.count({ where: { role: 'admin', revokedAt: null } })) {
      throw conflict('An admin already exists. Grant further admin roles from the admin portal.', 'ADMIN_EXISTS')
    }
    let user = await findTarget(tx, { wallet, email })
    if (!user && wallet) user = await tx.user.create({ data: { wallets: { create: { address: wallet, isPrimary: true } } } })
    if (!user) throw notFound('No account with that email. Sign up first, or bootstrap with a wallet address.')
    const g = await tx.roleGrant.create({ data: { userId: user.id, role: 'admin', reason, grantedBy: null } })
    await activity.record(tx, { actor: null, action: 'role.bootstrap_admin', entityType: 'role_grant', entityId: g.id, after: { userId: user.id, wallet, email, reason } })
    return publicGrant(g)
  })
}
