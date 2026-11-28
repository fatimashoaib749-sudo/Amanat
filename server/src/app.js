import { randomUUID } from 'node:crypto'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import cookie from '@fastify/cookie'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import { errorHandler } from './lib/errors.js'
import { installAuth } from './auth/guard.js'
import { createMailer } from './services/mailer.js'
import healthRoutes from './routes/health.js'
import authRoutes from './routes/auth.js'
import meRoutes from './routes/me.js'
import adminRoutes from './routes/admin.js'

/**
 * Builds the API without starting it, so tests can call routes directly.
 *
 * Layers: routes/ (HTTP only) → services/ (business rules) → the database (Prisma).
 * Permission checks live in auth/ and run on the server for every request.
 *
 * Rule for every route added here: the server may read the chain and store
 * off-chain records, but it never holds donor funds or decides where money goes.
 * The only transactions it may send are the release keeper's calls to the
 * contract's public releaseMilestone/checkDeadlines (R5, docs/BACKEND_PLAN.md).
 */
export async function buildApp(config, { prisma, mailer, logger = false } = {}) {
  if (!prisma) throw new Error('buildApp needs a database client (see src/db/client.js).')
  const app = Fastify({
    logger,
    genReqId: () => randomUUID(),
    bodyLimit: 1024 * 1024, // JSON bodies; file uploads get their own limit (D8) in a later phase
  })
  app.decorate('config', config)
  app.decorate('prisma', prisma)
  app.decorate('mailer', mailer ?? createMailer(config, app.log))

  app.setErrorHandler(errorHandler)
  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'No such endpoint.', requestId: request.id } })
  })
  app.addHook('onSend', async (request, reply) => {
    reply.header('x-request-id', request.id)
  })

  await app.register(helmet, { contentSecurityPolicy: false }) // the API serves JSON, not pages
  await app.register(cors, { origin: config.corsOrigins, credentials: true })
  await app.register(cookie)
  await app.register(rateLimit, { max: config.rateLimit.perMinute, timeWindow: '1 minute' })
  installAuth(app)

  await app.register(healthRoutes)
  await app.register(
    async (api) => {
      await api.register(authRoutes)
      await api.register(meRoutes)
      await api.register(adminRoutes)
    },
    { prefix: '/api/v1' },
  )

  return app
}
