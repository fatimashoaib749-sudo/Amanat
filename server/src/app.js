import Fastify from 'fastify'
import cors from '@fastify/cors'
import healthRoutes from './routes/health.js'

/**
 * Builds the API without starting it, so tests can call routes directly.
 * Rule for every route added here: the server may read the chain and store
 * off-chain records, but it never signs or sends a transaction that moves funds.
 */
export async function buildApp(config, { logger = false } = {}) {
  const app = Fastify({ logger })
  app.decorate('config', config)

  await app.register(cors, { origin: config.corsOrigins, credentials: true })
  await app.register(healthRoutes)

  return app
}
