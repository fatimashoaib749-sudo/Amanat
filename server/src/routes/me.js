import { z } from 'zod'
import * as siwe from '../services/siwe.js'
import * as users from '../services/users.js'
import * as passwords from '../services/passwords.js'
import { verificationEmail } from '../services/mailer.js'
import { actorOf, requirePermission } from '../auth/guard.js'
import { badRequest } from '../lib/errors.js'
import * as S from './schemas.js'

/** The signed-in user's own account: profile, wallets and password. */
export default async function meRoutes(app) {
  const { prisma: db, config, mailer } = app

  app.get('/me', async (request) => {
    const auth = requirePermission(request, 'account:read')
    return { user: users.publicUser(await users.getWithAccess(db, auth.userId)) }
  })

  app.patch('/me', async (request) => {
    const auth = requirePermission(request, 'account:update')
    const body = z.object({ displayName: S.displayName.nullable().optional(), email: S.email.nullable().optional() }).strict().parse(request.body)
    const { user, emailChanged } = await users.updateProfile(db, { actor: actorOf(request), userId: auth.userId, ...body, requestId: request.id })
    if (emailChanged) {
      const token = await passwords.issueVerification(db, { userId: user.id, email: user.email })
      await mailer.send(verificationEmail(config, { to: user.email, token }))
    }
    return { user: users.publicUser(user) }
  })

  app.post('/me/wallets/nonce', async (request) => {
    requirePermission(request, 'account:update')
    const body = z.object({ address: S.address }).parse(request.body)
    const { message, expiresAt } = await siwe.issueNonce(db, config, { address: body.address, purpose: 'link' })
    return { message, expiresAt: expiresAt.toISOString() }
  })

  app.post('/me/wallets', async (request, reply) => {
    const auth = requirePermission(request, 'account:update')
    const body = S.siweSigned.parse(request.body)
    const address = await siwe.verifySignedMessage(db, config, { ...body, purpose: 'link' })
    const user = await users.linkWallet(db, { actor: actorOf(request), userId: auth.userId, address, requestId: request.id })
    reply.status(201)
    return { user: users.publicUser(user) }
  })

  app.delete('/me/wallets/:address', async (request) => {
    const auth = requirePermission(request, 'account:update')
    const { address } = z.object({ address: S.address }).parse(request.params)
    const user = await users.unlinkWallet(db, { actor: actorOf(request), userId: auth.userId, address, requestId: request.id })
    return { user: users.publicUser(user) }
  })

  app.post('/me/password', async (request, reply) => {
    const auth = requirePermission(request, 'account:update')
    const body = z.object({ currentPassword: S.password.optional(), newPassword: S.password }).strict().parse(request.body)
    if (body.currentPassword && body.currentPassword === body.newPassword) throw badRequest('Choose a password different from your current one.')
    await passwords.setPassword(db, {
      actor: actorOf(request),
      userId: auth.userId,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
      keepTokenHash: auth.tokenHash,
      requestId: request.id,
    })
    reply.status(204)
  })
}
