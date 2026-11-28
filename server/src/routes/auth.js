import { z } from 'zod'
import * as siwe from '../services/siwe.js'
import * as sessions from '../services/sessions.js'
import * as users from '../services/users.js'
import * as passwords from '../services/passwords.js'
import { verificationEmail, resetEmail } from '../services/mailer.js'
import { requireUser } from '../auth/guard.js'
import { forbidden } from '../lib/errors.js'
import * as S from './schemas.js'

/** Sign-in by wallet (SIWE) or email and password, sessions, email verification and password reset. */
export default async function authRoutes(app) {
  const { prisma: db, config, mailer } = app
  const strict = { config: { rateLimit: { max: config.rateLimit.authPerMinute, timeWindow: '1 minute' } } }

  async function startSession(request, reply, user, method) {
    const s = await sessions.create(db, config, { userId: user.id, method, userAgent: request.headers['user-agent'] })
    reply.setCookie(config.session.cookieName, s.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.session.secure,
      path: '/',
      expires: s.expiresAt,
    })
    return { user: users.publicUser(user), csrfToken: s.csrfToken, expiresAt: s.expiresAt.toISOString() }
  }

  app.post('/auth/siwe/nonce', strict, async (request) => {
    const body = z.object({ address: S.address }).parse(request.body)
    const { message, expiresAt } = await siwe.issueNonce(db, config, { address: body.address, purpose: 'signin' })
    return { message, expiresAt: expiresAt.toISOString() }
  })

  app.post('/auth/siwe/verify', strict, async (request, reply) => {
    const body = S.siweSigned.parse(request.body)
    const address = await siwe.verifySignedMessage(db, config, { ...body, purpose: 'signin' })
    const { user, created } = await users.findOrCreateByWallet(db, address, { requestId: request.id })
    if (user.status !== 'active') throw forbidden('This account is suspended.', 'ACCOUNT_SUSPENDED')
    reply.status(created ? 201 : 200)
    return startSession(request, reply, user, 'siwe')
  })

  app.post('/auth/register', strict, async (request, reply) => {
    const body = z.object({ email: S.email, password: S.password, displayName: S.displayName.optional() }).parse(request.body)
    const { user, verifyToken } = await passwords.register(db, { ...body, requestId: request.id })
    await mailer.send(verificationEmail(config, { to: user.email, token: verifyToken }))
    reply.status(201)
    return startSession(request, reply, user, 'password')
  })

  app.post('/auth/login', strict, async (request, reply) => {
    const body = z.object({ email: S.email, password: S.password }).parse(request.body)
    const user = await passwords.login(db, body)
    return startSession(request, reply, user, 'password')
  })

  app.post('/auth/logout', async (request, reply) => {
    const auth = requireUser(request)
    await sessions.revoke(db, auth.token)
    reply.clearCookie(config.session.cookieName, { path: '/' })
    reply.status(204)
  })

  app.get('/auth/session', async (request) => {
    const auth = requireUser(request)
    const user = await users.getWithAccess(db, auth.userId)
    return { user: users.publicUser(user), csrfToken: sessions.csrfFor(auth.token) }
  })

  app.post('/auth/email/verify', strict, async (request, reply) => {
    const body = z.object({ token: S.token }).parse(request.body)
    await passwords.verifyEmail(db, { token: body.token, requestId: request.id })
    reply.status(204)
  })

  // Always 202, whether or not the email exists, so this can't be used to discover accounts.
  app.post('/auth/password/forgot', strict, async (request, reply) => {
    const body = z.object({ email: S.email }).parse(request.body)
    const reset = await passwords.requestReset(db, body)
    if (reset) await mailer.send(resetEmail(config, { to: reset.email, token: reset.token }))
    reply.status(202)
    return { message: 'If an account with a password uses that email, a reset link has been sent.' }
  })

  app.post('/auth/password/reset', strict, async (request, reply) => {
    const body = z.object({ token: S.token, password: S.password }).parse(request.body)
    await passwords.resetPassword(db, { token: body.token, newPassword: body.password, requestId: request.id })
    reply.status(204)
  })
}
