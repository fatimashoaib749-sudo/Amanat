import Fastify from 'fastify'
import cors from '@fastify/cors'
import healthRoutes from './routes/health.js'

/**
 * Builds the API without starting it, so tests can call routes directly.
 * Rule for every route added here: the server may read the chain and store
 * off-chain records, but it never holds donor funds or decides where money goes.
 * The only transactions it may send are the release keeper's calls to the
 * contract's public releaseMilestone/checkDeadlines (R5, docs/BACKEND_PLAN.md).
 */
export async function buildApp(config, { logger = false } = {}) {
  const app = Fastify({ logger })
  app.decorate('config', config)

  await app.register(cors, { origin: config.corsOrigins, credentials: true })
  await app.register(healthRoutes)

  return app
}
