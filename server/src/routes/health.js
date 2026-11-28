import { NETWORKS } from '@amanat/shared'

/** GET /health: is the API up, and which parts are configured yet. */
export default async function healthRoutes(app) {
  app.get('/health', async () => {
    const { chain, databaseUrl, pinataConfigured, rules } = app.config
    return {
      status: 'ok',
      rules,
      network: { name: NETWORKS[chain.network].name, chainId: NETWORKS[chain.network].chainId },
      contractDeployed: Boolean(chain.contractAddress),
      database: databaseUrl ? 'configured' : 'not configured',
      evidenceStorage: pinataConfigured ? 'configured' : 'not configured',
    }
  })
}
