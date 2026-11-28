import { NETWORKS } from '@amanat/shared'

/** GET /health: is the API up, is the database reachable, and which parts are configured. */
export default async function healthRoutes(app) {
  app.get('/health', async (request, reply) => {
    const { chain, pinataConfigured, rules } = app.config
    let database = 'ok'
    try {
      await app.prisma.$queryRaw`SELECT 1`
    } catch {
      database = 'unreachable'
    }
    if (database !== 'ok') reply.status(503)
    return {
      status: database === 'ok' ? 'ok' : 'degraded',
      database,
      rules,
      network: { name: NETWORKS[chain.network].name, chainId: NETWORKS[chain.network].chainId },
      contractDeployed: Boolean(chain.contractAddress),
      evidenceStorage: pinataConfigured ? 'configured' : 'not configured',
    }
  })
}
